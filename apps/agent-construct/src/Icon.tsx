import type React from 'react';
const shapes:Record<string,React.ReactNode>={
  sense:<><ellipse cx="12" cy="12" rx="9" ry="6"/><circle cx="12" cy="12" r="3"/></>,
  research:<><path d="m3 18 8-14 10 14zM11 4l2 14M3 18l10-5 8 5"/></>,
  compute:<><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3m6-3v3m-6 12v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3"/><rect x="10" y="10" width="4" height="4"/></>,
  decide:<><ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(-28 12 12)"/><ellipse cx="12" cy="12" rx="4" ry="9" transform="rotate(-26 12 12)"/><circle cx="12" cy="12" r="1.5"/></>,
  execute:<><path d="M4 5v14h5v-5H6m14-9v14h-5v-5h3M8 9h8m-3-3 3 3-3 3"/></>,
  memory:<><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v11c0 4 16 4 16 0V6M4 11c0 4 16 4 16 0"/></>,
  close:<path d="m7 7 10 10m0-10L7 17"/>, reset:<><path d="M5 9a8 8 0 1 1-.2 6M5 4v5h5"/></>,
  isolate:<><path d="M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4"/><path d="m7 10 5-3 5 3v5l-5 3-5-3zM7 10l5 3 5-3m-5 3v5"/></>,
  expand:<><path d="m4 10 8-4 8 4-8 4zM4 15l8 4 8-4M12 2v3m0 14v3"/></>,
  follow:<><path d="M5 17h5l9-10M11 7h8v8"/></>
};
export function Icon({name}:{name:string}){return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;}
