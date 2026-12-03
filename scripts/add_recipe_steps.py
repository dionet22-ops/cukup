"""add_recipe_steps.py — One-off, idempotent: add steps_id / steps_en to data/seed/recipes.json.

Usage (from the repository root):
    python scripts/add_recipe_steps.py

Inserts the step lists after each recipe's `protein_tag` line and keeps the rest of the file
(CRLF line endings, column alignment) byte-for-byte. Steps are plain home-cooking guidance:
no timings, no health or nutrition claims. Not money data; the Engine never reads them.
"""

from __future__ import annotations

import json
from pathlib import Path

PATH = Path(__file__).resolve().parents[1] / "data" / "seed" / "recipes.json"

# recipe id -> (steps_id, steps_en), each step is (title, text)
STEPS: dict[str, tuple[list[tuple[str, str]], list[tuple[str, str]]]] = {
    "telur_balado": (
        [
            ("Rebus telur", "Rebus telur sampai matang, dinginkan sebentar, lalu kupas."),
            ("Haluskan bumbu", "Haluskan cabai merah keriting, bawang merah, dan bawang putih."),
            ("Tumis bumbu", "Tumis bumbu halus dengan minyak sampai harum dan matang. Aduk perlahan."),
            ("Masukkan telur", "Masukkan telur, aduk sampai terbalut bumbu, masak sebentar lalu sajikan."),
        ],
        [
            ("Boil the eggs", "Boil the eggs until cooked, let them cool a little, then peel."),
            ("Grind the spices", "Grind the red curly chili, shallots and garlic."),
            ("Sauté the paste", "Sauté the ground paste in oil until fragrant and cooked. Stir slowly."),
            ("Add the eggs", "Add the eggs, stir until coated, cook briefly and serve."),
        ],
    ),
    "ayam_goreng_bumbu_kuning": (
        [
            ("Haluskan bumbu", "Haluskan bawang merah, bawang putih, kunyit, jahe, kemiri, dan serai yang dimemarkan."),
            ("Lumuri ayam", "Lumuri potongan ayam dengan bumbu halus dan garam, lalu diamkan sebentar."),
            ("Rebus ayam", "Masukkan ayam beserta bumbunya ke panci dengan sedikit air. Masak sampai air menyusut."),
            ("Goreng ayam", "Panaskan minyak, goreng ayam sampai kuning kecokelatan, lalu tiriskan."),
            ("Sajikan", "Sajikan selagi hangat bersama nasi dan lalapan."),
        ],
        [
            ("Grind the spices", "Grind shallots, garlic, turmeric, ginger and candlenuts. Bruise the lemongrass."),
            ("Coat the chicken", "Rub the chicken pieces with the paste and salt, then let them rest a while."),
            ("Simmer the chicken", "Put the chicken and its spices in a pot with a little water. Cook until the water reduces."),
            ("Fry the chicken", "Heat the oil, fry the chicken until golden brown, then drain."),
            ("Serve", "Serve warm with rice and fresh vegetables."),
        ],
    ),
    "sambal_goreng_ayam": (
        [
            ("Siapkan ayam", "Potong ayam, lalu goreng sebentar atau rebus sampai setengah matang."),
            ("Haluskan bumbu", "Haluskan cabai merah keriting, cabai rawit, bawang merah, dan bawang putih."),
            ("Tumis bumbu", "Tumis bumbu halus bersama lengkuas yang dimemarkan sampai harum."),
            ("Masukkan ayam", "Masukkan ayam, gula, dan garam. Aduk sampai bumbu merata."),
            ("Masak sampai meresap", "Tambahkan sedikit air, masak dengan api kecil sampai bumbu meresap, lalu sajikan."),
        ],
        [
            ("Prepare the chicken", "Cut the chicken, then fry briefly or boil until half cooked."),
            ("Grind the spices", "Grind red curly chili, bird's-eye chili, shallots and garlic."),
            ("Sauté the paste", "Sauté the ground paste with bruised galangal until fragrant."),
            ("Add the chicken", "Add the chicken, sugar and salt. Stir until the spices coat evenly."),
            ("Cook until absorbed", "Add a little water, cook on low heat until the sauce is absorbed, then serve."),
        ],
    ),
    "tumis_kangkung": (
        [
            ("Siapkan sayur", "Petik kangkung, cuci bersih, lalu tiriskan."),
            ("Iris bumbu", "Iris bawang merah, bawang putih, dan cabai merah besar."),
            ("Tumis bumbu", "Panaskan minyak, tumis irisan bumbu sampai harum."),
            ("Masukkan kangkung", "Masukkan kangkung, tambahkan kecap manis dan garam, lalu aduk cepat."),
        ],
        [
            ("Prepare the greens", "Pick the water spinach, wash well, then drain."),
            ("Slice the aromatics", "Slice shallots, garlic and large red chili."),
            ("Sauté the aromatics", "Heat the oil and sauté the sliced aromatics until fragrant."),
            ("Add the water spinach", "Add the water spinach, sweet soy sauce and salt, then stir quickly."),
        ],
    ),
    "tempe_orek": (
        [
            ("Potong tempe", "Potong tempe tipis-tipis atau dadu kecil."),
            ("Goreng tempe", "Goreng tempe sampai kekuningan, lalu tiriskan."),
            ("Tumis bumbu", "Tumis irisan bawang merah, bawang putih, dan cabai sampai harum."),
            ("Masukkan tempe", "Masukkan tempe, gula, dan kecap manis. Aduk sampai bumbu meresap."),
        ],
        [
            ("Cut the tempeh", "Cut the tempeh into thin slices or small cubes."),
            ("Fry the tempeh", "Fry the tempeh until golden, then drain."),
            ("Sauté the aromatics", "Sauté sliced shallots, garlic and chili until fragrant."),
            ("Add the tempeh", "Add the tempeh, sugar and sweet soy sauce. Stir until the flavor is absorbed."),
        ],
    ),
    "sayur_lodeh": (
        [
            ("Potong sayur", "Potong labu siam, kentang, wortel, dan kacang panjang."),
            ("Tumis bumbu", "Tumis bawang merah, bawang putih, cabai, dan lengkuas sampai harum."),
            ("Masukkan santan", "Tuang air dan santan, aduk perlahan agar santan tidak pecah."),
            ("Masukkan sayur", "Masukkan kentang dan wortel dahulu, lalu sayur lainnya."),
            ("Masak sampai empuk", "Masak sampai sayur empuk, beri garam secukupnya, lalu sajikan."),
        ],
        [
            ("Cut the vegetables", "Cut the chayote, potato, carrot and long beans."),
            ("Sauté the aromatics", "Sauté shallots, garlic, chili and galangal until fragrant."),
            ("Add the coconut milk", "Pour in water and coconut milk, stirring slowly so it does not split."),
            ("Add the vegetables", "Add the potato and carrot first, then the other vegetables."),
            ("Cook until tender", "Cook until the vegetables are tender, season with salt to taste, then serve."),
        ],
    ),
    "sayur_asam": (
        [
            ("Siapkan sayur", "Potong kacang panjang, labu siam, dan wortel. Siapkan melinjo."),
            ("Rebus air", "Rebus air bersama bawang merah, bawang putih, dan cabai rawit."),
            ("Masukkan bumbu asam", "Masukkan asam jawa dan gula, lalu aduk."),
            ("Masukkan sayur", "Masukkan sayur yang keras dahulu, lalu sayur lainnya."),
            ("Cicipi dan sajikan", "Masak sampai sayur empuk, cicipi rasanya, lalu sajikan hangat."),
        ],
        [
            ("Prepare the vegetables", "Cut the long beans, chayote and carrot. Set the melinjo aside."),
            ("Boil the water", "Boil water with shallots, garlic and bird's-eye chili."),
            ("Add the tamarind", "Add the tamarind and sugar, then stir."),
            ("Add the vegetables", "Add the firmer vegetables first, then the rest."),
            ("Taste and serve", "Cook until the vegetables are tender, taste, then serve warm."),
        ],
    ),
    "semur_daging": (
        [
            ("Potong daging", "Potong daging sapi dan kentang sesuai selera."),
            ("Tumis bumbu", "Tumis bawang merah, bawang putih, jahe, dan kemiri halus sampai harum."),
            ("Masukkan daging", "Masukkan daging, aduk sampai berubah warna, lalu tuang air."),
            ("Masak sampai empuk", "Tambahkan kecap manis dan gula. Masak dengan api kecil sampai daging empuk."),
            ("Masukkan kentang", "Masukkan kentang, masak sampai empuk dan kuah mengental, lalu sajikan."),
        ],
        [
            ("Cut the beef", "Cut the beef and potatoes to the size you like."),
            ("Sauté the aromatics", "Sauté shallots, garlic, ginger and ground candlenuts until fragrant."),
            ("Add the beef", "Add the beef, stir until it changes color, then pour in water."),
            ("Cook until tender", "Add sweet soy sauce and sugar. Cook on low heat until the beef is tender."),
            ("Add the potatoes", "Add the potatoes, cook until tender and the sauce thickens, then serve."),
        ],
    ),
}


def _block(key: str, steps: list[tuple[str, str]]) -> list[str]:
    rows = [json.dumps({"title": t, "text": x}, ensure_ascii=False) for t, x in steps]
    lines = [f'    "{key}": [']
    lines += [f"      {row}{',' if i < len(rows) - 1 else ''}" for i, row in enumerate(rows)]
    lines.append("    ],")
    return lines


def main() -> int:
    raw = PATH.read_bytes().decode("utf-8")
    if "steps_id" in raw:
        print("steps already present; nothing to do")
        return 0
    out: list[str] = []
    current = ""
    for line in raw.split("\r\n"):
        out.append(line)
        stripped = line.strip()
        if stripped.startswith('"id":'):
            current = stripped.split('"')[3]
        if stripped.startswith('"protein_tag"'):
            steps_id, steps_en = STEPS[current]
            out += _block("steps_id", steps_id) + _block("steps_en", steps_en)
    PATH.write_bytes("\r\n".join(out).encode("utf-8"))
    json.loads(PATH.read_text(encoding="utf-8"))  # still valid JSON
    print("steps added")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
