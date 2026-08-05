# AptiPrep — Client

React frontend for the AptiPrep assessment platform.

## Tech Stack

- **React 19** with hooks and Suspense
- **Vite 8** for blazing-fast builds
- **Tailwind CSS 3** for responsive styling
- **Redux Toolkit** + **Zustand** for state management
- **React Router 7** with lazy loading
- **Socket.io Client** for real-time features
- **Framer Motion** for animations
- **TipTap** rich text editor
- **Recharts** for analytics charts

## Scripts

```bash
npm run dev      # Start dev server (http://localhost:5173)
npm run build    # Production build → dist/
npm run preview  # Preview production build locally
npm run lint     # Run ESLint
```

## Environment Variables

Create a `.env` file in the `client/` directory for production builds:

```env
VITE_API_URL=https://your-api.onrender.com/api
VITE_SOCKET_URL=https://your-api.onrender.com
```

For local development, these default to `http://localhost:5000`.
