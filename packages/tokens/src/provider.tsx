import {
  type ComponentPropsWithoutRef,
  createContext,
  type ReactNode,
  useContext,
} from "react";

export type ThemeMode = "light" | "dark";
export type ThemeContext = "app" | "content";
/**
 * Opt-in brand theme. Unset keeps the original tokens; "wcosd" applies the
 * Woodworking Community of San Diego palette, display face and heading
 * styles (see theme.css). Temporary: once every app has opted in, the
 * brand becomes the default and this prop goes away.
 */
export type ThemeBrand = "wcosd";

export interface ThemeState {
  theme: ThemeMode;
  context: ThemeContext;
  brand?: ThemeBrand;
}

const ThemeStateContext = createContext<ThemeState | null>(null);

export interface ThemeProviderProps
  extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  theme: ThemeMode;
  context: ThemeContext;
  brand?: ThemeBrand;
  children?: ReactNode;
}

/**
 * Typed sugar over the `data-theme`/`data-context`/`data-brand` attributes
 * (SDF-12).
 * The attributes alone are sufficient for pure-CSS consumers; this wrapper
 * is only for components-package consumers that want the values back via
 * `useTheme`.
 */
export function ThemeProvider({
  theme,
  context,
  brand,
  children,
  ...rest
}: ThemeProviderProps) {
  return (
    <ThemeStateContext.Provider value={{ theme, context, brand }}>
      <div
        data-theme={theme}
        data-context={context}
        data-brand={brand}
        {...rest}
      >
        {children}
      </div>
    </ThemeStateContext.Provider>
  );
}

export function useTheme(): ThemeState {
  const value = useContext(ThemeStateContext);
  if (!value) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return value;
}
