import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { RouterProvider } from './router';
import { WikiProvider } from './store';
import { CommentProvider } from './comments';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider>
      <WikiProvider>
        <CommentProvider>
          <App />
        </CommentProvider>
      </WikiProvider>
    </RouterProvider>
  </React.StrictMode>
);
