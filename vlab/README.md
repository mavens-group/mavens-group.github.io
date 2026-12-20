# Virtual Lab Suite

## Adding or changing a lab

`src/framework` owns the whole look: layout, type, colour, plots, tables and forms. A lab in `src/labs` is a plain `.ts` file with one hook that returns a `LabView` (see `src/framework/types.ts`): what to show, never how it looks. `src/labs/hall.ts` is the example to copy.

1. Put the physics in `src/utils/<lab>.ts` as pure functions.
2. Describe the page in `src/labs/<lab>.ts`, using `useLabSession` for samples, recording and submitting, and `useRun` for the measurement itself: produce the data as the run advances, never all at once.
3. Add it to `src/labs/registry.ts`, and its record columns to `RUN_SCHEMAS`.

`npm run lint` fails if a lab file contains markup, colours or styles. If a lab needs something new, add it to the framework so that every lab gets it.

## The Quantum ESPRESSO lab

The lab is fully static: it plays back real `pw.x` 7.5 runs stored in `src/data/qe/runs.json`, so it works in GitLab Pages without `pw.x` on the web host. `scripts/generate-qe-data.py` rebuilds that file in a few minutes.

Students can run their own calculations with the input the page downloads, or with the Google Colab notebook in `public/qe/qe-lab.ipynb`, and open the output file in the page.

`server/qe-server.mjs` (`npm run qe-server`) is a local bridge to `pw.x` that the lab does not use.

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
