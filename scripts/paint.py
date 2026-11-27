"""Draw Plutinus's original raster illustrations with Pillow and aggdraw."""

from pathlib import Path
import math
import random
import re

import aggdraw
from PIL import Image, ImageColor, ImageDraw


ART = Path(__file__).resolve().parents[1] / "public" / "art"
ART.mkdir(parents=True, exist_ok=True)
INK = "#242b55"
SNOW = "#f8f9ef"
BLUE = "#8dc9e9"
MINT = "#bdf4d5"
PALETTES = {
    "laundry": ("#e8e0ff", "#d7c7f8", "#b59ee4"),
    "dishes": ("#d8eeff", "#bddfff", "#99bde8"),
    "table": ("#ffead7", "#f9d7ba", "#ebb08d"),
    "plants": ("#dbf2da", "#bee6cc", "#93c9ae"),
}


class Canvas:
    def __init__(self, width, height, fill=None, scale=3):
        self.width, self.height, self.scale = width, height, scale
        self.image = Image.new("RGBA", (width * scale, height * scale), fill)

    def path(self, data, fill=None, outline=None, width=2, origin=(0, 0), zoom=1):
        tokens = iter(re.findall(r"[MLCZ]|-?\d+(?:\.\d+)?", data))
        path = aggdraw.Path()
        for command in tokens:
            if command == "Z":
                path.close()
                continue
            count = {"M": 2, "L": 2, "C": 6}[command]
            points = [
                (float(next(tokens)) * zoom + origin[i % 2]) * self.scale
                for i in range(count)
            ]
            {"M": path.moveto, "L": path.lineto, "C": path.curveto}[command](*points)
        draw = aggdraw.Draw(self.image)
        args = (
            aggdraw.Brush(fill) if fill else None,
            aggdraw.Pen(outline, width * zoom * self.scale) if outline else None,
        )
        draw.path(path, *args)
        draw.flush()

    def ellipse(self, x, y, w, h, fill, outline=None, width=2):
        bounds = [(x - w / 2, y - h / 2), (x + w / 2, y + h / 2)]
        ImageDraw.Draw(self.image).ellipse(
            [tuple(round(c * self.scale) for c in point) for point in bounds],
            fill, outline, max(1, round(width * self.scale)),
        )

    def line(self, points, fill, width=2):
        ImageDraw.Draw(self.image).line(
            [tuple(round(c * self.scale) for c in point) for point in points],
            fill, max(1, round(width * self.scale)), joint="curve",
        )

    def round(self, x, y, w, h, radius, color, outline=None, width=2):
        ImageDraw.Draw(self.image).rounded_rectangle(
            [x * self.scale, y * self.scale, (x + w) * self.scale, (y + h) * self.scale],
            radius * self.scale, color, outline, max(1, round(width * self.scale)),
        )

    def sparkle(self, x, y, radius, fill="#fff6d0"):
        self.path(
            "M0 -10 C2 -3 3 -2 10 0 C3 2 2 3 0 10 C-2 3 -3 2 -10 0 C-3 -2 -2 -3 0 -10 Z",
            fill, origin=(x, y), zoom=radius / 10,
        )

    def paste(self, layer, x, y):
        assert self.scale == layer.scale
        self.image.alpha_composite(layer.image, (round(x * self.scale), round(y * self.scale)))

    def save(self, name, density=2):
        dest = ART / name
        img = self.image.resize((round(self.width * density), round(self.height * density)), Image.Resampling.LANCZOS)
        img.save(dest, quality=90, method=6)


def yeti(color="#69ccba", mood="son"):
    c = Canvas(240, 297)
    paint = c.path
    paint("M64 236 C59 246 56 264 47 272 C41 280 49 288 62 288 L94 289 C105 289 110 279 112 268 L128 268 C130 281 135 288 145 288 L180 288 C195 288 197 276 184 269 L172 251 Z", "#81aeda", INK, 3.5)
    paint("M57 153 C48 156 38 161 29 173 L22 190 L29 190 L17 211 L24 211 L18 226 C23 241 50 238 63 215 L59 244 L67 239 L66 255 L74 250 L80 269 L90 263 L104 274 L113 268 L131 275 L139 269 L157 273 L162 264 L174 267 L177 253 L184 257 L183 226 C196 244 217 232 222 220 L218 211 L225 210 L212 189 L219 190 C211 172 200 160 178 151 Z", "#d3deec", INK, 3.5)
    paint("M57 156 C39 169 31 193 28 207 L36 203 L31 224 C42 226 57 208 64 198 L61 225 L69 221 L68 241 L76 236 L79 255 L86 250 L92 264 L106 256 L115 268 L127 259 L139 269 L146 257 L161 261 L165 243 L176 247 L169 215 L176 219 L172 202 C185 219 203 227 210 220 L203 206 L211 208 C204 183 197 169 177 155 Z", SNOW)
    paint("M41 90 C37 60 50 35 73 24 L68 18 L88 17 L85 9 L104 14 L116 5 L124 14 L142 10 L139 19 L155 17 L151 23 C180 29 194 57 193 85 L201 95 L195 101 L201 114 L194 119 L196 133 L187 133 C181 161 156 179 120 181 C84 181 58 167 50 140 L41 142 L45 130 L35 130 L41 118 L34 114 L42 103 L34 101 Z", SNOW, INK, 3.5)
    paint("M44 129 L52 130 C62 156 82 167 120 169 C156 167 180 152 188 126 L190 130 C182 165 156 180 120 180 C84 180 60 164 50 140 L42 141 Z", "#d5e0eb")
    c.ellipse(51, 100, 24, 36, "#75a8d6", INK, 2.5)
    c.ellipse(185, 100, 24, 36, "#75a8d6", INK, 2.5)
    paint("M64 82 C73 66 92 64 118 74 C146 62 168 66 176 88 C185 109 177 140 163 151 C147 161 89 162 72 150 C59 139 54 101 64 82 Z", BLUE, INK, 3.1)
    paint("M64 118 C70 146 86 154 116 154 C143 154 163 146 174 128 C169 149 156 157 120 158 C92 158 72 155 64 132 Z", "#77aed6")
    paint("M70 87 C79 80 90 80 96 85 M139 85 C148 80 159 82 166 89", None, "#485784", 2.3)
    c.ellipse(88, 103, 29, 29, "#fff8e6", INK, 2.4)
    c.ellipse(149, 103, 29, 29, "#fff8e6", INK, 2.4)
    c.ellipse(89, 104, 12, 16, INK)
    c.ellipse(148, 104, 12, 16, INK)
    c.ellipse(91, 100, 4, 5, "#ffffff")
    c.ellipse(150, 100, 4, 5, "#ffffff")
    c.ellipse(76, 126, 18, 9, "#ef9caf")
    c.ellipse(160, 126, 18, 9, "#ef9caf")
    paint("M108 116 C111 108 125 108 128 116 C127 122 111 123 108 116 Z", "#5d78ab", INK, 1.8)
    paint("M103 133 C112 142 125 145 134 132 C126 135 112 136 103 133 Z", INK, INK, 1.4)
    paint("M119 142 C124 137 129 138 131 136 C130 142 124 144 119 142 Z", "#f2a4b7")
    if mood in ("grandma", "grandpa"):
        c.ellipse(88, 104, 42, 35, None, "#55466f", 2.7)
        c.ellipse(149, 104, 42, 35, None, "#55466f", 2.7)
        paint("M109 105 C115 100 121 100 127 105", None, "#55466f", 3)
    if mood == "lofi":
        paint("M63 74 C47 58 54 37 68 40 C77 29 96 36 95 49 C109 58 87 68 75 70 Z", "#ebb3e7", INK, 2.4)
        c.ellipse(73, 53, 12, 11, "#d982b6", INK, 1.8)
    if mood == "dad":
        paint("M72 49 C88 19 118 15 144 26 C157 21 169 32 170 49 C147 57 92 58 72 49 Z", "#7facdf", INK, 2.4)
        paint("M62 51 C88 42 147 44 175 51 L173 64 C142 57 100 57 64 66 Z", "#abddf5", INK, 2.4)
    if mood == "grandpa":
        paint("M72 126 C87 116 101 121 112 126 C124 121 146 119 157 127 C148 132 134 133 118 130 C105 135 82 133 72 126 Z", "#fffbeb", INK, 1.7)
    paint("M55 155 C77 169 151 181 182 151 L186 174 C158 197 84 191 56 174 Z", color, INK, 3)
    paint("M61 163 C95 180 153 185 180 161", None, "#fff7dc", 2.5)
    paint("M144 179 C140 203 151 224 143 246 L157 241 L161 248 L171 243 L182 245 C185 216 163 198 170 173 Z", color, INK, 3)
    paint("M148 234 L178 230 M149 224 L175 220", None, "#fdf5df", 3)
    paint("M30 214 C14 207 9 223 15 235 C21 248 40 243 44 232 C47 224 43 220 38 224 C39 217 35 213 30 214 Z", BLUE, INK, 2.7)
    paint("M203 214 C220 208 231 221 225 232 C217 245 201 243 195 232 C193 225 196 221 201 224 C197 218 199 216 203 214 Z", BLUE, INK, 2.7)
    return c


def pine(c, x, y, size, fill, snow):
    c.path("M-3 81 L3 81 L3 104 L-3 104 Z", "#334373", origin=(x, y), zoom=size)
    c.path("M0 0 L24 40 L14 39 L37 67 L22 65 L46 94 C22 101 -22 101 -46 94 L-22 65 L-37 67 L-14 39 L-24 40 Z", fill, origin=(x, y), zoom=size)
    c.path("M0 0 L24 40 L7 37 L0 29 L-8 38 L-24 40 Z M-15 50 L-21 66 L-6 68 L3 60 L15 67 L37 67 L27 56 L15 57 L1 52 Z M-22 73 L-39 90 C-22 96 -9 93 -1 84 L10 91 L34 90 L24 79 L13 80 L3 73 L-8 81 Z", snow, origin=(x, y), zoom=size)


def cabin(c, x, y, size):
    def p(data, fill, outline=INK, width=2.4):
        c.path(data, fill, outline, width, origin=(x, y), zoom=size)

    p("M45 53 L163 25 L197 66 L175 115 L56 133 Z", "#434a78")
    p("M0 62 L79 65 L116 124 L38 139 L0 111 Z", "#71577f")
    p("M6 66 L49 28 L88 68 L88 139 L7 139 Z", "#a07383")
    p("M87 69 L186 47 L186 121 L88 139 Z", "#795d82")
    p("M97 82 L185 63 M93 103 L184 84 M90 124 L183 106 M10 91 L84 88 M12 112 L84 108", None, "#544b72", 1.6)
    p("M126 36 L126 4 L146 2 L147 39 Z", "#966b91")
    p("M122 8 L122 0 L148 -3 L151 5 Z", "#d6e5f4")
    p("M-8 73 L43 14 L146 -8 L201 54 L189 67 L94 87 L44 32 L1 80 Z", "#303460")
    p("M-11 67 L41 11 L145 -12 L203 53 L192 58 L178 56 L167 64 L151 64 L132 73 L115 72 L95 81 L44 29 L3 74 Z", "#d9e8fb")
    p("M27 91 L53 89 L53 114 L27 116 Z", "#ffd08f")
    p("M40 91 L40 115 M27 103 L53 101", None, "#825a66", 1.5)
    p("M123 87 L149 82 L149 109 L123 115 Z", "#ffd08f")
    p("M135 85 L135 112 M123 101 L149 95", None, "#825a66", 1.5)
    p("M61 136 L61 103 C61 91 78 90 79 104 L79 139", "#54476d")
    p("M-2 138 C20 131 31 135 55 136 C67 133 78 136 87 136 L188 118 C198 121 194 127 182 130 L84 146 C62 148 23 144 -2 145 Z", "#e4edfd", None)


def ribbon_gift(c, x, y, size):
    def p(data, fill, width=2.8):
        c.path(data, fill, INK, width, origin=(x, y), zoom=size)

    p("M42 36 C25 32 16 14 28 12 C41 10 44 20 50 35 C56 17 70 10 77 18 C84 28 64 35 52 38 Z", "#f5aa92")
    p("M12 54 L90 54 L88 101 L16 101 Z", "#a8b9f1")
    p("M12 58 L89 58 L89 68 L13 68 Z", "#8a9cdb", 0)
    p("M8 37 L95 37 L95 58 L8 58 Z", "#d0d0ff")
    p("M46 37 L58 37 L58 101 L46 101 Z", "#f4a787", 1.6)
    c.sparkle(x + 23 * size, y + 74 * size, 6 * size, "#fff2bf")


def landscape():
    c = Canvas(720, 400, "#232b5e")
    sky = ImageDraw.Draw(c.image)
    for y in range(400 * c.scale):
        f = y / (400 * c.scale)
        rgb = tuple(round(a * (1 - f) + b * f) for a, b in zip((39, 42, 97), (89, 109, 166)))
        sky.line(((0, y), (720 * c.scale, y)), rgb)
    c.ellipse(511, 105, 100, 100, "#6675ad")
    c.ellipse(511, 105, 76, 76, "#c7caf1")
    c.ellipse(511, 105, 63, 63, "#fcdfbf")
    c.ellipse(528, 92, 65, 65, "#d4d1ef")
    c.path("M0 244 L46 223 L172 166 L202 184 L300 100 L368 154 L430 126 L517 212 L607 136 L720 194 L720 400 L0 400 Z", "#596da9")
    c.path("M221 168 L300 100 L368 154 L331 145 L310 155 L287 135 L269 151 L255 151 Z M399 147 L430 126 L491 186 L442 161 L425 167 Z M559 179 L607 136 L672 172 L632 161 L609 168 L594 152 Z", "#b6c7e9")
    c.path("M0 262 C96 229 182 233 266 248 C371 268 417 211 513 230 C603 249 645 226 720 223 L720 400 L0 400 Z", "#7994c7")
    c.path("M0 301 C105 263 204 268 293 270 C416 275 483 259 584 273 C666 286 713 266 720 264 L720 400 L0 400 Z", "#a9c1e3")
    c.path("M0 326 C119 297 192 296 282 309 C401 328 514 303 591 312 C644 319 690 319 720 313 L720 400 L0 400 Z", "#d9e8fa")
    c.path("M348 400 C389 364 521 356 546 343 C563 334 535 319 563 313 C578 313 591 317 597 317 C575 326 600 338 588 350 C576 365 519 378 512 400 Z", "#c2d6ee")
    for x, y, s in [(77, 205, .6), (131, 219, .47), (191, 194, .71), (465, 222, .45), (637, 195, .9), (684, 189, .96), (711, 227, .7)]:
        pine(c, x, y, s, "#4c6b93", "#abc5e5")
    cabin(c, 463, 195, .92)
    c.path("M588 190 C591 179 606 179 601 167 C596 155 608 149 614 151 M599 157 C600 150 593 146 599 139", None, "#929bc4", 2.2)
    pine(c, 661, 225, .98, "#406b87", "#d9e7fa")
    pine(c, 219, 254, .62, "#4d7993", "#dceafa")
    c.ellipse(338, 356, 202, 30, "#a5bedc")
    c.paste(yeti(), 218, 66)
    ribbon_gift(c, 393, 260, .73)
    c.sparkle(475, 274, 8, "#fff9d1")
    c.sparkle(257, 96, 10, "#f9e2b3")
    c.sparkle(568, 48, 8, "#fff0c2")
    c.sparkle(664, 98, 6, "#d3effe")
    c.sparkle(459, 81, 6, "#d3effe")
    rng = random.Random(73)
    for _ in range(105):
        x, y = rng.uniform(0, 720), rng.uniform(9, 400)
        if 238 < x < 441 and 95 < y < 359:
            continue
        radius = rng.choice((.8, 1.1, 1.5, 2))
        c.ellipse(x, y, radius * 2, radius * 2, rng.choice(("#b4caed", "#e8f4fc", "#c1cee9")))
    c.save("cabin.webp")


def task_art(slug):
    base, soft, accent = PALETTES[slug]
    c = Canvas(280, 141, base)
    for x in range(9, 280, 16):
        for y in range(10, 141, 16):
            c.ellipse(x, y, 2.1, 2.1, soft)
    c.ellipse(147, 77, 135, 100, soft)
    c.ellipse(144, 120, 130, 13, accent)
    p = c.path
    if slug == "laundry":
        p("M98 91 L92 66 C91 59 103 52 108 49 L119 47 C126 57 132 54 136 46 L148 47 L163 60 L152 74 L149 104 L103 108 Z", "#9baaef", INK, 2.6)
        p("M137 78 L144 56 L156 50 C159 56 169 54 173 49 L184 52 L198 67 L187 80 L183 107 L144 107 Z", "#f79ea7", INK, 2.6)
        p("M153 71 L176 72 M152 78 L174 79 M152 85 L173 86", None, "#fbd0be", 2.7)
        p("M94 85 L193 85 L182 121 C160 128 126 128 106 121 Z", "#f4b880", INK, 2.6)
        c.round(92, 82, 103, 9, 4, "#ffda8e", INK, 2.4)
        for x in range(109, 184, 14):
            c.round(x, 96, 8, 17, 3, "#c58376", INK, 1.1)
    if slug == "dishes":
        c.ellipse(142, 100, 115, 36, "#76a5d8", INK, 3)
        c.ellipse(141, 87, 114, 38, "#e7f0ff", INK, 3)
        c.ellipse(139, 77, 114, 51, "#f8f5ed", INK, 2.8)
        c.ellipse(139, 76, 78, 32, "#bcdffa", "#698abd", 2.1)
        c.ellipse(137, 76, 54, 18, "#d6edff")
        for x, y, r in [(99, 63, 9), (112, 49, 8), (127, 55, 13), (144, 52, 11), (158, 59, 9), (165, 45, 6), (91, 39, 6)]:
            c.ellipse(x, y, r * 2, r * 2, "#fafaff", "#81a7db", 1.4)
            c.ellipse(x - r * .32, y - r * .30, r * .54, r * .33, "#c6ddfd")
        p("M177 93 L193 77 L214 81 L214 91 L197 108 L177 103 Z", "#e9ad53", INK, 2)
        p("M177 93 L193 77 L214 81 L197 98 Z", "#ffe395", INK, 1.8)
    if slug == "table":
        p("M77 57 L193 47 L206 107 L85 117 Z", "#df938b", INK, 2.3)
        for i in range(6):
            c.line([(82 + i, 67 + i * 8), (194 + i, 57 + i * 8)], "#eea6a0", 1.5)
        c.ellipse(138, 84, 70, 54, "#fff7df", INK, 2.4)
        c.ellipse(138, 84, 52, 39, "#ffd9be", "#d39f98", 1.8)
        c.ellipse(138, 84, 39, 28, "#ffe9cd")
        p("M94 68 L94 79 C95 84 98 84 99 78 L99 68 M96 68 L96 101 M175 68 C180 73 180 80 175 83 L175 105", None, "#474d79", 2)
        p("M182 48 L204 46 L200 68 L185 69 Z", "#9bbcd5", INK, 2)
        c.ellipse(193, 47, 23, 8, "#dbf0f8", INK, 2)
        c.ellipse(194, 48, 13, 3, "#7cb7dc")
    if slug == "plants":
        p("M112 81 C103 59 82 62 84 84 C75 90 78 102 88 103 C96 113 118 109 122 97 M166 82 L194 66 L201 70 L181 92 Z", "#83bcb3", INK, 2.5)
        p("M97 111 C89 100 91 85 107 81 L153 78 C176 78 185 98 174 113 Z", "#8abcc1", INK, 2.5)
        c.ellipse(135, 82, 42, 13, "#4e797f", INK, 2.4)
        c.ellipse(135, 80, 29, 7, "#b0dfd0")
        p("M107 96 C111 104 121 106 131 105", None, "#b8e4da", 2.6)
        p("M153 71 C153 52 150 38 145 31 M153 58 C136 56 124 42 127 33 C146 34 152 46 153 58 M154 56 C157 38 172 35 180 37 C180 49 169 56 154 56", "#66ad8e", INK, 2.2)
        p("M136 65 L171 65 L167 82 L141 82 Z", "#eb996c", INK, 2.1)
        c.round(134, 64, 39, 7, 3, "#f8b087", INK, 1.8)
        p("M205 70 C213 72 213 82 207 84 C203 84 199 81 202 76 Z", "#91d6de")
    c.sparkle(62, 75, 7, "#fff9e4")
    c.sparkle(220, 50, 10, "#fff8e5")
    c.sparkle(226, 88, 5, "#fff8e5")
    c.save(slug + ".webp")


def avatar(slug, mood, color):
    c = Canvas(56, 56, PALETTES[slug][1])
    portrait = yeti(color, mood)
    crop = portrait.image.crop((25 * 3, 2 * 3, 214 * 3, 191 * 3)).resize((52 * 3, 52 * 3), Image.Resampling.LANCZOS)
    c.image.alpha_composite(crop, (2 * 3, 4 * 3))
    c.save(slug + "-avatar.webp")


def item(c, name):
    c.ellipse(75, 92, 91, 11, "#cbc5de")
    p = c.path
    if name == "scarf":
        p("M44 49 C43 26 67 21 83 23 C103 23 117 36 111 50 C109 56 102 60 93 60 L96 89 L89 92 L84 90 L79 93 L72 91 L69 63 L63 64 L57 86 L50 88 L45 85 L39 86 L36 82 L43 58 Z", "#a8a3e7", INK, 2.7)
        p("M45 44 C64 56 91 54 111 42 M45 52 C65 64 91 60 107 53 M41 75 L60 79 M71 78 L95 77 M72 83 L95 82", None, "#e7e0ff", 3)
        p("M53 35 C66 28 93 28 103 39 C92 43 65 45 53 35 Z", "#766fb6", INK, 2)
    elif name == "mug":
        p("M104 48 C133 38 140 73 114 79 L104 79 L103 71 C122 70 123 50 105 55 Z", "#6d9ed1", INK, 2.5)
        p("M38 43 L110 43 L107 80 C105 94 44 96 41 82 Z", "#8ac3e7", INK, 2.9)
        p("M53 56 L56 78 C64 84 76 83 81 82", None, "#b9e5f5", 2.8)
        c.ellipse(74, 44, 72, 17, "#c6e7f8", INK, 2.7)
        c.ellipse(74, 45, 57, 10, "#866178")
        for x, y in [(65, 44), (73, 46), (81, 43)]:
            c.ellipse(x, y, 6, 3.6, "#fff2ca")
        p("M58 34 C50 26 66 21 63 14 M82 33 C76 26 90 22 87 16", None, "#edf8f8", 2.3)
        c.sparkle(81, 68, 10, "#fff2cb")
    elif name == "pie":
        p("M28 60 L122 60 L112 85 C111 96 45 96 41 85 Z", "#e59d76", INK, 2.6)
        c.ellipse(75, 60, 96, 36, "#f6c78f", INK, 2.8)
        c.ellipse(75, 59, 76, 25, "#a55f8d", "#7e4e75", 1.7)
        for offset in [-15, -4, 7, 18]:
            c.line([(44, 52 + offset / 3), (102, 66 + offset / 4)], "#e9ac7b", 3.4)
            c.line([(52, 65 + offset / 4), (96, 50 + offset / 4)], "#f2bc80", 3.4)
        for x, y in [(44, 77), (55, 82), (70, 83), (86, 83), (101, 82), (110, 76)]:
            c.line([(x, y), (x + 2, y + 4)], "#9b5e73", 1.7)
    else:
        p("M75 63 C75 45 72 33 70 24 M73 45 C51 44 40 30 42 19 C61 20 75 29 73 45 M75 45 C75 29 87 22 105 23 C104 37 92 46 75 45 M75 54 C63 56 53 52 49 45 C58 42 70 43 75 54", "#7ac2a0", INK, 2.5)
        p("M48 64 L102 64 L94 87 C88 94 60 94 55 87 Z", "#ed997d", INK, 2.7)
        c.round(45, 59, 60, 11, 4, "#ffc4a0", INK, 2.4)
        c.sparkle(75, 81, 6, "#fff5cc")
    c.sparkle(25, 45, 6, "#fff6d4")
    c.sparkle(120, 30, 8, "#fff6d4")


def gift_room():
    c = Canvas(240, 130)
    c.ellipse(130, 104, 215, 24, "#d7d4fb")
    c.ellipse(135, 68, 143, 107, "#eee6ff")
    ribbon_gift(c, 87, 30, .82)
    ribbon_gift(c, 144, 48, .63)
    c.sparkle(63, 40, 13, "#f5ac82")
    c.sparkle(193, 31, 11, "#9184d3")
    c.sparkle(213, 65, 6, "#f5ac82")
    c.sparkle(67, 80, 7, "#9184d3")
    c.save("gift-room.webp")


def mark():
    c = Canvas(64, 64, scale=8)
    c.round(1, 1, 62, 62, 17, "#2e376e")
    for angle in range(0, 360, 60):
        radians = math.radians(angle)
        def point(r, a=radians):
            return (32 + math.sin(a) * r, 32 + math.cos(a) * r)
        c.line([point(0), point(19)], "#c7f4e0", 2.8)
        for branch in (-.25, .25):
            c.line([point(12), point(18, radians + branch)], "#c7f4e0", 2.8)
    c.save("mark.png", 8)


def piece(name, fill="#a7b8eb"):
    c = Canvas(48, 48)
    p = c.path
    if name == "shirt":
        p("M15 10 L20 8 C20 15 28 16 29 8 L34 10 L44 17 L38 25 L33 22 L33 42 L15 42 L15 22 L10 25 L4 17 Z", fill, INK, 2)
        p("M17 36 L31 36", None, "#f7f1fa", 1.4)
    elif name == "socks":
        p("M25 9 L35 7 L36 27 C36 32 33 36 28 37 L19 37 C14 37 12 33 15 30 L25 26 Z", fill, INK, 2)
        p("M15 11 L25 11 L25 31 C24 36 19 40 14 40 L7 40 C3 40 1 36 5 32 L15 29 Z", fill, INK, 2)
        p("M15 16 L25 16 M26 13 L35 12", None, "#f9ecf2", 2)
    elif name == "scarf":
        p("M14 14 C8 5 34 3 37 14 C38 19 33 22 29 23 L32 40 L25 42 L22 26 L19 25 L14 37 L7 35 L11 22 C7 18 9 15 14 14 Z", fill, INK, 2)
        p("M11 17 C18 24 28 22 35 16 M9 31 L15 33 M24 36 L31 35", None, "#ffeef7", 1.8)
    elif name == "hat":
        c.ellipse(25, 9, 10, 9, fill, INK, 2)
        p("M8 31 C10 7 35 7 40 30 Z", fill, INK, 2)
        c.round(6, 28, 36, 10, 3, "#d8c9ed", INK, 2)
    elif name == "shorts":
        p("M9 12 L39 12 L42 37 L27 39 L24 29 L21 39 L6 37 Z", fill, INK, 2)
        p("M9 16 L39 16 M13 19 C15 23 20 24 22 21 M26 21 C29 25 33 24 36 21", None, "#d6e6f4", 1.4)
    elif name == "basket":
        p("M8 22 L41 22 L37 41 L12 41 Z", "#e7a574", INK, 2)
        c.round(6, 18, 37, 7, 3, "#ffcf93", INK, 1.7)
        p("M14 29 L16 38 M21 29 L22 38 M28 29 L27 38 M35 29 L33 38", None, "#9b5b68", 1.7)
    elif name == "plate":
        c.ellipse(24, 24, 40, 34, "#fff5de", INK, 2)
        c.ellipse(24, 24, 29, 23, "#d4e6f7", "#8eabd3", 1.4)
        c.ellipse(24, 24, 18, 13, "#e3eff9")
    elif name == "fork":
        p("M17 6 L17 15 C17 22 31 22 31 15 L31 6 M24 6 L24 42", None, "#343a66", 2.8)
        p("M20 6 L20 15 M28 6 L28 15", None, "#777dad", 1.2)
    elif name == "knife":
        p("M26 5 C17 16 19 26 20 29 L25 29 L24 42 L29 42 L30 5 Z", "#c6d4e6", INK, 2)
    elif name == "cup":
        p("M31 18 C43 14 45 31 33 32 L32 28 C38 28 39 22 32 23 Z", "#759ecc", INK, 1.7)
        p("M10 13 L34 13 L31 37 C28 41 15 41 13 37 Z", "#9ccfed", INK, 2)
        c.ellipse(22, 13, 24, 8, "#d4edf6", INK, 1.7)
    elif name == "plant":
        p("M24 32 C24 15 23 11 22 7 M24 21 C13 21 6 14 8 6 C17 6 22 12 24 21 M24 22 C26 12 31 7 42 8 C40 16 34 22 24 22", "#7bbfa2", INK, 1.9)
        p("M12 27 L36 27 L32 42 L16 42 Z", "#eb9a80", INK, 1.9)
        c.round(11, 25, 26, 5, 2, "#fbd2aa", INK, 1.3)
    elif name == "drop":
        p("M24 4 C18 14 9 22 9 30 C9 48 39 47 39 31 C39 22 29 12 24 4 Z", "#a5dcf3", INK, 2)
        p("M15 31 C15 36 17 38 22 39", None, "#f8f7f0", 2)
    else:
        c.ellipse(24, 24, 36, 36, "#c3f0d4", "#579d82", 2)
        p("M15 24 L21 30 L33 17", None, "#376d59", 3)
    return c


def window(c, x, y, accent, lit=False):
    c.round(x, y, 48, 41, 4, "#5c527b", "#3c365c", 1.5)
    c.round(x + 3, y + 3, 42, 35, 2, "#8aa7d3" if not lit else "#b0aad6")
    c.path(f"M{x + 4} {y + 32} L{x + 21} {y + 19} L{x + 32} {y + 28} L{x + 44} {y + 21} L{x + 44} {y + 38} L{x + 4} {y + 38} Z", "#d5e5f6")
    c.line([(x + 24, y + 3), (x + 24, y + 38)], "#5b5984", 2)
    c.line([(x + 3, y + 22), (x + 45, y + 22)], "#5b5984", 2)
    c.line([(x - 3, y + 42), (x + 51, y + 42)], accent, 4)
    for dx, dy in ((10, 8), (17, 17), (31, 11), (38, 6)):
        c.ellipse(x + dx, y + dy, 2, 2, "#e8f1f9")


def painted_room(slug, ready=False):
    wall, soft, accent = PALETTES[slug]
    if ready:
        warm = ImageColor.getrgb("#ffd5a2")
        wall = tuple(round(old * .66 + new * .34) for old, new in zip(ImageColor.getrgb(wall), warm))
        soft = tuple(round(old * .76 + new * .24) for old, new in zip(ImageColor.getrgb(soft), warm))
    c = Canvas(336, 172, "#534976")
    c.path("M6 9 L330 9 L330 105 L6 105 Z", wall)
    c.path("M6 9 L28 22 L28 100 L6 113 Z M330 9 L308 22 L308 100 L330 113 Z", accent)
    for y in range(30, 99, 10):
        c.line([(28, y), (308, y)], soft, 1.3)
    c.path("M6 113 L28 99 L308 99 L330 113 L330 164 L6 164 Z", "#c89582" if ready else "#b98585", "#675272", 2)
    for y in (117, 132, 147, 161):
        c.line([(8, y), (328, y)], "#9f727f", 1.6)
    for x in (56, 108, 162, 223, 280):
        c.line([(x, 102), (x - 15, 163)], "#a57880", 1.1)
    c.round(90, 128, 141, 29, 8, soft, accent, 2)
    c.round(98, 133, 125, 19, 6, accent)
    c.sparkle(160, 143, 6, wall)
    window(c, 118, 24, "#7c5f7c", ready)
    c.round(188, 35, 73, 7, 2, "#845d79", "#5c496e", 1.6)
    c.round(213, 24, 10, 12, 2, "#d3adca", "#7b6385", 1.2)
    c.round(228, 20, 9, 16, 2, "#a8c5de", "#7b6385", 1.2)
    if slug == "laundry":
        c.round(58, 53, 49, 60, 5, "#dedbf0", INK, 2)
        c.line([(61, 65), (103, 65)], "#8783ad", 1.6)
        c.ellipse(82, 85, 30, 30, "#a7c6e5", "#5f6290", 3)
        c.ellipse(83, 85, 20, 19, "#77a6cf", "#5f6290", 1.5)
        if ready:
            c.round(194, 85, 88, 32, 4, "#b77678", INK, 2)
            for x, color in ((200, "#f8ddbc"), (243, "#888fc6")):
                c.round(x, 71, 31, 9, 3, color, "#635679", 1.5)
                c.round(x + 2, 64, 28, 8, 3, "#b9d6ea", "#635679", 1.3)
                c.round(x - 1, 58, 29, 7, 3, "#e5afc7", "#635679", 1.3)
            c.sparkle(274, 57, 8, "#fff4d7")
        else:
            c.paste(piece("basket"), 204, 80)
            c.paste(piece("shirt", "#e5afc7"), 219, 66)
            c.paste(piece("socks", "#8273b5"), 255, 104)
    elif slug == "dishes":
        c.round(152, 73, 130, 40, 4, "#7898b9", INK, 2)
        c.round(145, 69, 143, 10, 4, "#b2cce2", INK, 2)
        c.ellipse(211, 72, 58, 11, "#d6edfa", INK, 1.3)
        c.path("M211 72 L211 59 C211 51 225 51 225 59 L225 63", None, "#5e6c90", 3)
        c.line([(176, 80), (176, 112)], "#5d7195", 1.7)
        c.line([(250, 80), (250, 112)], "#5d7195", 1.7)
        if ready:
            c.round(232, 77, 62, 11, 3, "#bb8b83", "#6a5378", 1.4)
            for x in (243, 254, 265, 276):
                c.ellipse(x, 68, 17, 25, "#fff3df", "#6d80a7", 1.7)
            c.line([(236, 78), (291, 78)], "#905d76", 2.3)
            c.sparkle(283, 47, 7, "#fff4d7")
        else:
            c.paste(piece("plate"), 246, 47)
            c.ellipse(272, 73, 11, 4, "#b97b70", "#895e70", 1.1)
            c.ellipse(266, 68, 6, 4, "#b97b70", "#895e70", 1.1)
    elif slug == "table":
        c.round(75, 89, 170, 39, 9, "#bc7770", INK, 2)
        for x in (87, 226):
            c.round(x, 122, 9, 18, 2, "#a9676f", INK, 1.3)
        c.round(78, 87, 165, 20, 9, "#e7ac91", INK, 1.7)
        c.round(141, 89, 42, 14, 3, "#b57992", "#9c647e", 1.3)
        if ready:
            for x in (106, 207):
                c.ellipse(x, 95, 29, 11, "#fff2d7", "#b9898b", 1.6)
                c.line([(x - 19, 91), (x - 17, 98)], "#66618c", 2)
                c.line([(x + 18, 91), (x + 19, 98)], "#66618c", 2)
            c.ellipse(163, 95, 34, 12, "#e3ab72", "#925d77", 1.6)
            c.line([(155, 92), (162, 97)], "#925d77", 1.5)
            c.line([(166, 92), (172, 96)], "#925d77", 1.5)
            c.sparkle(177, 74, 7, "#fffcdf")
        else:
            c.paste(piece("cup"), 201, 63)
    else:
        c.round(185, 82, 112, 9, 4, "#b68180", "#645477", 1.7)
        c.round(193, 91, 8, 28, 2, "#b68180", "#645477", 1.3)
        c.round(283, 91, 8, 28, 2, "#b68180", "#645477", 1.3)
        for i, x in enumerate((184, 220, 254)):
            c.paste(piece("plant"), x, 40 + 2 * i)
        c.paste(piece("plant"), 62, 72)
        if ready:
            for x in (209, 245, 279, 86):
                c.ellipse(x, 84 if x > 100 else 117, 27, 5, "#8ab6cc", "#517a95", 1.2)
            c.sparkle(226, 48, 7, "#fff4d7")
            c.sparkle(289, 58, 5, "#fff4d7")
        else:
            c.ellipse(208, 86, 25, 5, "#bb8f84")
            c.ellipse(245, 86, 25, 5, "#bb8f84")
    if ready:
        c.ellipse(293, 43, 27, 27, "#f6daa0")
        c.round(290, 39, 6, 10, 2, "#fff8d2", "#795d79", 1.2)
        c.sparkle(293, 36, 4, "#fff9e1")
    c.save("room-" + slug + ("-ready" if ready else "") + ".webp")


def campaign_art():
    for i, (name, fill) in enumerate([
        ("shirt", "#fff5de"), ("socks", "#c5ecd8"), ("shirt", "#526495"), ("socks", "#92588b"),
        ("scarf", "#e9a8b9"), ("hat", "#65598e"), ("shirt", "#c4daff"), ("shorts", "#52799e"),
    ]):
        piece(name, fill).save(f"piece-garment-{i}.webp")
    for name in ("basket", "plate", "fork", "knife", "cup", "plant", "drop", "check"):
        piece(name).save("piece-" + name + ".webp")
    for slug in PALETTES:
        painted_room(slug)
        painted_room(slug, ready=True)
    for suffix, color in [("", "#69ccba"), ("-winter", "#a8a3e7"), ("-aurora", "#eb9fbe")]:
        yeti(color).save("yeti" + suffix + ".webp", .5)

    scene = Canvas(360, 190, "#6d5679")
    scene.path("M0 112 L360 112 L360 190 L0 190 Z", "#9b6c85")
    for y in (14, 36, 58, 80, 102, 146, 176):
        scene.line([(0, y), (360, y)], "#8a6786", 2)
    window(scene, 149, 19, "#d2a1a1")
    for i, (mood, accent) in enumerate([("lofi", "#bd91da"), ("dad", "#75a1d1"), ("son", "#74caba"), ("grandma", "#ea9ab0"), ("grandpa", "#a7d1ac")]):
        portrait = yeti(accent, mood)
        crop = portrait.image.crop((22 * 3, 0, 218 * 3, 220 * 3)).resize((58 * 3, 65 * 3), Image.Resampling.LANCZOS)
        scene.image.alpha_composite(crop, ((27 + i * 61) * 3, (75 if i != 2 else 88) * 3))
    scene.ellipse(179, 153, 273, 53, "#b8787e", "#583e64", 2.8)
    scene.ellipse(179, 146, 272, 49, "#e6ac92", "#583e64", 2.8)
    for x in (85, 120, 240, 273):
        scene.ellipse(x, 143, 30, 10, "#fff1d8", "#a87484", 1.4)
    scene.ellipse(180, 147, 58, 20, "#684772", "#6a4c70", 1.2)
    scene.ellipse(180, 144, 56, 17, "#eec281", "#6a4c70", 1.5)
    for x in (158, 169, 180, 191):
        scene.line([(x, 140), (x + 10, 149)], "#b77876", 2)
    scene.sparkle(93, 51, 8, "#ffd49b")
    scene.sparkle(266, 52, 8, "#ffd49b")
    scene.save("ending.webp")


if __name__ == "__main__":
    landscape()
    for slug, mood, accent, gift in [
        ("laundry", "lofi", "#c9b0ea", "scarf"),
        ("dishes", "dad", "#876dcc", "mug"),
        ("table", "grandma", "#eaa2ad", "pie"),
        ("plants", "grandpa", "#9dd0a9", "sprout"),
    ]:
        task_art(slug)
        avatar(slug, mood, accent)
        gift_canvas = Canvas(150, 114)
        item(gift_canvas, gift)
        gift_canvas.save(gift + ".webp")
        r, g, b, a = gift_canvas.image.split()
        gift_canvas.image = Image.merge("RGBA", (g, b, r, a))
        gift_canvas.save(gift + "-supper.webp")
    gift_room()
    mark()
    campaign_art()
