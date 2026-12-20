import type { Meta, StoryObj } from "@storybook/react-vite";
import { NavLink } from "./NavLink.js";

const meta: Meta<typeof NavLink> = {
  component: NavLink,
};

export default meta;
type Story = StoryObj<typeof NavLink>;

/** diw's header nav; "My registrations" is the current page. */
export const HeaderNav: Story = {
  render: () => (
    <nav aria-label="Fair registration" className="flex flex-wrap gap-1">
      <NavLink href="#slots">Volunteer slots</NavLink>
      <NavLink href="#mine" isActive>My registrations</NavLink>
      <NavLink href="#profile">Profile</NavLink>
      <NavLink href="#admin">Admin</NavLink>
    </nav>
  ),
};
