import { useNavigate } from "react-router-dom";
import { AppContext } from "./navigationContext";

type AppContextProviderProps = {
  children: React.ReactNode;
};

export const AppContextProvider = (props: AppContextProviderProps) => {
  const navigate = useNavigate();

  const value = {
    navigate,
  };

  return (
    <AppContext.Provider value={value}>{props.children}</AppContext.Provider>
  );
};
