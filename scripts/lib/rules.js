// What a guide may contain. The website (mchub-dk/frontend) renders exactly
// this, so change the two together.

export const LANGUAGES = ["da"];

export const CATEGORY_FILE = "_kategori.yml";
export const ASSETS_DIR = "_assets";

// File and folder names: lowercase letters, digits and single hyphens.
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// The block textures the website can draw as a category icon (lib/blocks.ts).
export const BLOCKS = [
  "grass",
  "dirt",
  "stone",
  "deepslate",
  "bedrock",
  "log",
  "leaves",
  "coal",
  "iron",
  "gold",
  "diamond",
];

export const IMAGE_TYPES = ["png", "jpg", "jpeg", "webp", "avif"];
export const CLIP_TYPES = ["mp4", "webm"];
export const MAX_IMAGE_BYTES = 500 * 1024;
export const MAX_CLIP_BYTES = 3 * 1024 * 1024;

// :::tip ... :::
export const CONTAINER_DIRECTIVES = ["tip", "advarsel"];
// ::video{youtube="..."} and ::klip[Beskrivelse]{src="..."}
export const LEAF_DIRECTIVES = ["video", "klip"];

// A YouTube video id, as in youtube.com/watch?v=<id>.
export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
