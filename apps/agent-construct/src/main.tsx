import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConstructApp } from './ConstructApp';
import './exhibit.css';

createRoot(document.getElementById('root')!).render(<StrictMode><ConstructApp/></StrictMode>);
