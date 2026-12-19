import { createContext, useContext } from "react";

export const PageTop = createContext<() => void>(() => {});
export const usePageTop = () => useContext(PageTop);
