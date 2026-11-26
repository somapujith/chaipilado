import { createContext, useContext } from 'react';

/** { creator, stats:{data,error,loading}, reloadStats(), applyStats(fn(prev)->next) } */
export const DashContext = createContext(null);

export function useDash() {
  const v = useContext(DashContext);
  if (!v) throw new Error('useDash must be used inside the dashboard shell');
  return v;
}

// Where the dashboard guard sends a visitor once the session ends. Normally the login page; set to '/' right
// before an intentional log out / account deletion so the guard doesn't win the race against navigate('/').
let exitTo = null;
export const setDashboardExit = (path) => { exitTo = path; };
export const getDashboardExit = () => exitTo;
