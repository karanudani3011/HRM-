# React + Vite

## Deversh doctor matrimony portal

- User routes live under `/portal/deversh/*` and require the existing Firebase sign-in.
- User profile, browse, connection, chat and call actions use the deployed `matrimony-api` Edge Function through `src/lib/matrimonyApi.js`. Do not query matrimony tables from the browser.
- Admin login uses `admin-api`; the session token stays in `sessionStorage` as `hrm_admin_token`. Matrimony administration is available in the existing Admin Dashboard under Doctor Matrimonial.
- Profile photos use the existing Cloudinary helper. Certificate files use the signed upload URL returned by `matrimony-api` or `admin-api` and the existing Supabase Storage client.
- The Edge Functions and configured `.env` must be available for integration testing. No keys are stored in source or this README.

### Manual integration checklist

1. Register with a verified Firebase account; check photo/certificate upload, consent, and the profile created through `matrimony-api`.
2. Sign in as admin, create a profile, handle duplicate email with “Create anyway”, edit, view, verify, disable/enable, and delete it.
3. Sign in as two Firebase accounts; browse each other's profiles, send a request, accept it, exchange messages, then start and accept a video call.
4. Confirm disabled profiles disappear from browse and cannot message or call; verify the global incoming call prompt and call history.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
