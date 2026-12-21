import { ThemeProvider } from "@sdwa/tokens";
import type { Preview } from "@storybook/react-vite";
import "@sdwa/tokens/theme.css";

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: "todo",
    },
  },
  globalTypes: {
    brand: {
      description: "Brand theme (data-brand)",
      toolbar: {
        title: "Brand",
        icon: "paintbrush",
        items: [
          { value: "wcosd", title: "WCoSD" },
          { value: "none", title: "Original" },
        ],
        dynamicTitle: true,
      },
    },
    theme: {
      description: "Color scheme (data-theme)",
      toolbar: {
        title: "Theme",
        icon: "circlehollow",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
    context: {
      description: "Design system context (data-context)",
      toolbar: {
        title: "Context",
        icon: "component",
        items: [
          { value: "app", title: "App" },
          { value: "content", title: "Content" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    brand: "wcosd",
    theme: "light",
    context: "app",
  },
  decorators: [
    (Story, context) => {
      const { theme, context: dsContext, brand } = context.globals;
      // ThemeProvider (not a bare div) so overlays that portal to <body>
      // (Modal, Popover) pick up the toolbar theme, as they do in AppLayout.
      return (
        <ThemeProvider
          theme={theme}
          context={dsContext}
          brand={brand === "wcosd" ? "wcosd" : undefined}
          className="bg-background text-foreground"
          // Full-bleed stories (layout: "fullscreen", e.g. AppShell) get no
          // padding, so they show edge to edge as they will in an app.
          style={{
            padding: context.parameters.layout === "fullscreen" ? 0 : "1rem",
            minHeight: "100vh",
          }}
        >
          <Story />
        </ThemeProvider>
      );
    },
  ],
};

export default preview;
