module plutinus::rewards;

use std::bcs;
use std::string::{Self, String};
use sui::clock::Clock;
use sui::display_registry::{Self, DisplayRegistry};
use sui::dynamic_field as fields;
use sui::ed25519::ed25519_verify;
use sui::event;
use sui::package::{Self, Publisher};

const EInvalidPermit: u64 = 0;
const EAlreadyClaimed: u64 = 1;
const EExpired: u64 = 2;
const EInvalidIssuer: u64 = 3;

public struct REWARDS has drop {}
public struct Registry has key { id: UID, issuer: vector<u8> }
public struct IssuerCap has key, store { id: UID, registry: ID }

public struct Permit has drop {
    domain: vector<u8>,
    registry: address,
    player: address,
    lesson: u8,
    tier: u8,
    completion: u128,
    expires: u64,
}

public struct Receipt has copy, drop, store { player: address, gift: ID }
public struct Gift has key, store {
    id: UID,
    lesson: u8,
    tier: u8,
    title: String,
    giver: String,
    description: String,
}
public struct GiftClaimed has copy, drop {
    player: address,
    completion: u128,
    lesson: u8,
    tier: u8,
    gift: ID,
}

fun init(witness: REWARDS, ctx: &mut TxContext) {
    transfer::public_transfer(package::claim(witness, ctx), ctx.sender());
    let registry = Registry { id: object::new(ctx), issuer: vector[] };
    let cap = IssuerCap { id: object::new(ctx), registry: object::id(&registry) };
    transfer::share_object(registry);
    transfer::public_transfer(cap, ctx.sender());
}

public fun set_issuer(registry: &mut Registry, cap: &IssuerCap, public_key: vector<u8>) {
    assert!(cap.registry == object::id(registry) && public_key.length() == 32, EInvalidIssuer);
    registry.issuer = public_key;
}

#[allow(lint(self_transfer))]
public fun register_display(registry: &mut DisplayRegistry, publisher: &mut Publisher, ctx: &mut TxContext) {
    let (mut display, cap) = display_registry::new_with_publisher<Gift>(registry, publisher, ctx);
    display.set(&cap, string::utf8(b"name"), string::utf8(b"{title}"));
    display.set(&cap, string::utf8(b"description"), string::utf8(b"{description}"));
    display.set(&cap, string::utf8(b"project_name"), string::utf8(b"Plutinus"));
    display_registry::share(display);
    transfer::public_transfer(cap, ctx.sender());
}

#[allow(lint(self_transfer))]
public fun claim(
    registry: &mut Registry,
    lesson: u8,
    tier: u8,
    completion: u128,
    expires: u64,
    signature: vector<u8>,
    clock: &Clock,
    ctx: &mut TxContext,
) {
    let player = ctx.sender();
    assert!(!fields::exists(&registry.id, completion), EAlreadyClaimed);
    assert!(expires >= clock.timestamp_ms(), EExpired);
    let permit = Permit {
        domain: b"plutinus-gift-v2",
        registry: object::id_address(registry),
        player, lesson, tier, completion, expires,
    };
    assert!(
        registry.issuer.length() == 32 && signature.length() == 64 &&
        ed25519_verify(&signature, &registry.issuer, &bcs::to_bytes(&permit)),
        EInvalidPermit,
    );
    let (title, giver, description) = lesson_details(lesson, tier);
    let gift = Gift {
        id: object::new(ctx), lesson, tier,
        title: string::utf8(title),
        giver: string::utf8(giver),
        description: string::utf8(description),
    };
    let gift_id = object::id(&gift);
    fields::add(&mut registry.id, completion, Receipt { player, gift: gift_id });
    event::emit(GiftClaimed { player, completion, lesson, tier, gift: gift_id });
    transfer::public_transfer(gift, player);
}

fun lesson_details(lesson: u8, tier: u8): (vector<u8>, vector<u8>, vector<u8>) {
    assert!(tier <= 1, EInvalidPermit);
    if (lesson == 1) {
        (if (tier == 0) b"Winter Scarf" else b"Aurora Scarf", b"Lofi", b"A hand-knit scarf from Lofi for sorting the laundry.")
    } else if (lesson == 2) {
        (if (tier == 0) b"Cocoa Mug" else b"Starlight Mug", b"Dad", b"A cocoa mug from Dad for washing the dishes.")
    } else if (lesson == 3) {
        (if (tier == 0) b"Berry Pie" else b"Supper Pie", b"Grandma", b"A berry pie from Grandma for setting the table.")
    } else if (lesson == 4) {
        (if (tier == 0) b"Little Sprout" else b"Winter Fern", b"Grandpa", b"An indoor plant from Grandpa for taking care of the sunroom.")
    } else { abort EInvalidPermit }
}

#[test_only]
public fun init_for_testing(issuer: vector<u8>, ctx: &mut TxContext) {
    transfer::share_object(Registry { id: object::new(ctx), issuer });
}
