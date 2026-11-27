#[test_only]
module plutinus::rewards_tests;

use plutinus::rewards::{Self, Registry};
use sui::clock;
use sui::test_scenario;

const PLAYER: address = @0xA;

#[test, expected_failure(abort_code = rewards::EInvalidPermit)]
fun wrong_signature_cannot_mint() {
    let mut scenario = test_scenario::begin(PLAYER);
    rewards::init_for_testing(
        x"d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
        scenario.ctx(),
    );
    scenario.next_tx(PLAYER);
    let mut registry = scenario.take_shared<Registry>();
    let clock = clock::create_for_testing(scenario.ctx());
    rewards::claim(&mut registry, 1, 0, 45, 10,
        x"00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
        &clock, scenario.ctx());
    clock.destroy_for_testing();
    test_scenario::return_shared(registry);
    scenario.end();
}

#[test, expected_failure(abort_code = rewards::EExpired)]
fun expired_signature_cannot_mint() {
    let mut scenario = test_scenario::begin(PLAYER);
    rewards::init_for_testing(vector[], scenario.ctx());
    scenario.next_tx(PLAYER);
    let mut registry = scenario.take_shared<Registry>();
    let mut clock = clock::create_for_testing(scenario.ctx());
    clock.increment_for_testing(11);
    rewards::claim(&mut registry, 1, 0, 45, 10, vector[], &clock, scenario.ctx());
    clock.destroy_for_testing();
    test_scenario::return_shared(registry);
    scenario.end();
}
