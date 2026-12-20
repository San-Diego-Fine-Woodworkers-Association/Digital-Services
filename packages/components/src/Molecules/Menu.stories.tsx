import type { Meta, StoryObj } from "@storybook/react-vite";
import { CalendarPlus, ChevronDown, LogOut, User } from "lucide-react";
import { Button } from "../Atoms/Button.js";
import {
  Menu,
  MenuItem,
  MenuSection,
  MenuSeparator,
  MenuTrigger,
} from "./Menu.js";
import { ToastRegion, toast } from "./Toast.js";

const meta: Meta<typeof Menu> = {
  component: Menu,
};

export default meta;
type Story = StoryObj<typeof Menu>;

/** diw's account menu: grouped links and an action. */
export const AccountMenu: Story = {
  render: () => (
    <div className="flex justify-end p-4 pb-56">
      <MenuTrigger>
        <Button variant="quiet">
          Jane Doe <ChevronDown aria-hidden="true" className="ml-1 size-4" />
        </Button>
        <Menu placement="bottom end">
          <MenuSection title="Fair">
            <MenuItem href="#my-registrations" icon={<User aria-hidden="true" />}>
              My registrations
            </MenuItem>
            <MenuItem href="#admin">Admin</MenuItem>
          </MenuSection>
          <MenuSeparator />
          <MenuSection>
            <MenuItem
              icon={<LogOut aria-hidden="true" />}
              onAction={() => toast.info("Signed out.")}
            >
              Sign out
            </MenuItem>
          </MenuSection>
        </Menu>
      </MenuTrigger>
      <ToastRegion />
    </div>
  ),
};

/** diw's "Add to Calendar" on a registration. */
export const AddToCalendar: Story = {
  render: () => (
    <div className="p-4 pb-48">
      <MenuTrigger>
        <Button variant="secondary">
          <CalendarPlus aria-hidden="true" className="mr-1.5 size-4" />
          Add to calendar
          <ChevronDown aria-hidden="true" className="ml-1 size-4" />
        </Button>
        <Menu onAction={(key) => toast.success(`Opening ${String(key)}…`)}>
          <MenuItem id="Google Calendar">Google Calendar</MenuItem>
          <MenuItem id="Apple Calendar">Apple Calendar (.ics)</MenuItem>
          <MenuItem id="Outlook">Outlook</MenuItem>
        </Menu>
      </MenuTrigger>
      <ToastRegion />
    </div>
  ),
};
