import React from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

// An explicit development-only branch keeps fixtures and preview code out of
// the production player bundle, including when the query is supplied there.
const preview = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
const load = preview?.has("effects-preview")
  ? import("./EffectsPreview.tsx").then(module => module.EffectsPreview)
  : preview?.has("story-preview")
    ? import("./StoryPreview.tsx").then(module => module.StoryPreview)
    : import("./App.tsx").then(module => module.App);
load.then(Component => createRoot(document.getElementById("root")).render(
  <React.StrictMode><Component /></React.StrictMode>,
));
