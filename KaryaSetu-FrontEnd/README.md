# React + Vite

## KaryaSetu frontend dependencies

The frontend is a JavaScript application built with React and Vite. Versions below match the ranges declared in `package.json`. That file, together with `package-lock.json`, is the source of truth for installing dependencies.

### Application dependencies

| Package | Declared version | Purpose |
|---|---:|---|
| `react` | `^19.3.1` | UI components and application state |
| `react-dom` | `^19.3.1` | Renders React into the browser DOM |
| `leaflet` | `^1.9.4` | Interactive maps |
| `react-leaflet` | `^5.0.0` | React components for Leaflet maps |

### Development and lint dependencies

| Package | Declared version | Purpose |
|---|---:|---|
| `vite` | `^7.3.8` | Development server and production bundler |
| `@vitejs/plugin-react` | `^5.2.0` | React support in Vite |
| `eslint` | `^10.15.0` | JavaScript linting |
| `@eslint/js` | `^10.0.1` | ESLint's core JavaScript rules |
| `eslint-plugin-react-hooks` | `^7.1.1` | React Hooks lint rules |
| `eslint-plugin-react-refresh` | `^0.5.8` | React Fast Refresh lint rules |
| `globals` | `^17.14.0` | Global names for ESLint environments |
| `@types/react` | `^19.3.0` | React type declarations for editor/tooling support |
| `@types/react-dom` | `^19.3.0` | React DOM type declarations for editor/tooling support |

No separate frontend `requirements.txt` is used: that filename is conventionally for Python/pip dependencies. The backend's `KaryaSetu-BackEnd/requirements.txt` is for the FastAPI project and should not contain npm packages.

### Install and run

Run these commands from the `KaryaSetu-FrontEnd` directory:

```powershell
npm install
npm run dev
```

Other available scripts:

```powershell
npm run lint
npm run build
npm run preview
```

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
