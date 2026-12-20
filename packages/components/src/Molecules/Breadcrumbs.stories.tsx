import type { Meta, StoryObj } from "@storybook/react-vite";
import { Breadcrumb, Breadcrumbs } from "./Breadcrumbs.js";

const meta: Meta<typeof Breadcrumbs> = {
  component: Breadcrumbs,
};

export default meta;
type Story = StoryObj<typeof Breadcrumbs>;

/** diw's admin trail. The last crumb is the current page. */
export const AdminTrail: Story = {
  render: () => (
    <Breadcrumbs>
      <Breadcrumb href="#admin">Dashboard</Breadcrumb>
      <Breadcrumb href="#roles">Roles</Breadcrumb>
      <Breadcrumb>Booth greeter</Breadcrumb>
    </Breadcrumbs>
  ),
};
