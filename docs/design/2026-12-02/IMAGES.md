# Dish photos (frontend/public/dishes/*.webp)

- 8 images, one per recipe id, generated on 2026-12-02 with ChatGPT image generation in the owner's account (prompts: square food photograph of the Indonesian dish on a speckled cream ceramic plate or bowl, warm natural light, cream linen, no text, no logos, no people). Original generated assets, not copied from any site or other repository.
- Exported 800x800 WebP (quality 0.82) by the orchestrator. The app's DishImage component loads `/dishes/<recipe_id>.webp` and falls back to PlaceholderArt when a file is missing.
- The images illustrate the dish; they do not show exact portions or ingredients used for the Engine's cost.
