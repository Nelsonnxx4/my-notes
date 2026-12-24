import { Bell, ListTodo, PanelsTopLeft, PencilRuler, Users } from "lucide-react";

export const creativeRoutes = [
  { path: "/shared", label: "Shared with me", icon: Users },
  { path: "/tasks", label: "Tasks", icon: ListTodo },
  { path: "/reminders", label: "Reminders", icon: Bell },
  { path: "/templates", label: "Templates", icon: PanelsTopLeft },
  { path: "/sketch", label: "Sketch", icon: PencilRuler },
];
