# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Tailwind CSS

Tailwind CSS v4 is configured with the Vite plugin. Add utility classes in your JSX; styles are loaded through `src/index.css`.

## shadcn/ui

shadcn/ui is initialized for JavaScript with the `@/*` alias mapped to `src/`. Add components with `npx shadcn@latest add <component>` from this directory; generated components use `.jsx`.

## Resident authentication

The `/register` and `/login` routes use the Express API through the Vite `/api` proxy. Run `npm run dev` from this directory to start both Vite and the backend in development; the backend loads its configuration from `backend/.env`. Resident registration requires a six-digit residence code, a room number, and a password of at least 12 characters with lowercase, uppercase, numeric, and special characters, no whitespace, and no more than 72 UTF-8 bytes. Enter the residence code as six digits; leading zeroes are significant. The browser displays password requirements and current strength, and the server enforces the same rules. Auth state is restored from the HttpOnly cookie.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
