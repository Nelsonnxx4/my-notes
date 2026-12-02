import {
  BookStack,
  Earth,
  Highlighter,
  OpenBook,
  SpiralNotebook,
  YellowPencil,
} from "trazo-stickers";

export const categories = ["All", "Life", "Work", "School"] as const;
export type Category = (typeof categories)[number];
export const templates = [
  {
    id: "weekly-planner",
    category: "Life",
    title: "Weekly planner",
    sticker: SpiralNotebook,
    paper: "bg-[#d9eee4]",
    description: "Give the week a focus and a little breathing room.",
    html: "<h2>What matters this week?</h2><p>One thing I want to make time for:</p><h2>On the calendar</h2><ul><li>Monday & Tuesday:</li><li>Wednesday & Thursday:</li><li>Friday & the weekend:</li></ul><h2>Weekly reflection</h2><p>What gave me energy?</p>",
  },
  {
    id: "travel-plan",
    category: "Life",
    title: "Travel plan",
    sticker: Earth,
    paper: "bg-[#dbeafa]",
    description: "Keep bookings, places and packing notes together.",
    html: "<h2>Destination & dates</h2><p>Where I'm going:</p><h2>Reservations</h2><p>Transport, accommodation and confirmation numbers:</p><h2>Day by day</h2><ol><li>Arrival:</li><li>Places to explore:</li><li>Journey home:</li></ol><h2>Before I leave</h2><p>Pack, confirm and download:</p>",
  },
  {
    id: "meeting-notes",
    category: "Work",
    title: "Meeting notes",
    sticker: YellowPencil,
    paper: "bg-[#f9e7bd]",
    description: "Capture the decisions and who owns the next step.",
    html: "<h2>At the table</h2><p>Date and attendees:</p><h2>Agenda</h2><ol><li>What needs a decision?</li><li>What needs an update?</li></ol><h2>Decisions</h2><p>We agreed to:</p><h2>Follow-up</h2><p>Action · Owner · Due date</p>",
  },
  {
    id: "project-management",
    category: "Work",
    title: "Project brief",
    sticker: Highlighter,
    paper: "bg-[#eedcf0]",
    description: "Lay out the outcome, milestones and open questions.",
    html: "<h2>Outcome</h2><p>Describe what success looks like.</p><h2>Scope</h2><p>Deliverables and constraints:</p><h2>Milestones</h2><ol><li>Kickoff:</li><li>Review:</li><li>Delivery:</li></ol><h2>Open questions</h2><p>Who can help resolve each one?</p>",
  },
  {
    id: "class-notes",
    category: "School",
    title: "Class notes",
    sticker: BookStack,
    paper: "bg-[#e1e7cd]",
    description: "Keep concepts, examples and questions from class.",
    html: "<h2>Course & topic</h2><p>Lecture date:</p><h2>Key concepts</h2><ul><li>Term and definition:</li><li>Worked example:</li></ul><h2>Questions for class</h2><p>What needs another explanation?</p><h2>Before the next class</h2><p>Reading or practice:</p>",
  },
  {
    id: "cornell-notes",
    category: "School",
    title: "Cornell notes",
    sticker: OpenBook,
    paper: "bg-[#f4ddd1]",
    description: "Turn lecture notes into recall prompts and a summary.",
    html: "<h2>Notes</h2><p>Capture the main argument and supporting examples.</p><h2>Recall cues</h2><ul><li>Which question brings the main idea to mind?</li><li>Which term should I be able to explain?</li></ul><h2>Summary</h2><p>Explain the topic in three sentences from memory.</p>",
  },
] as const;
export type NoteTemplate = (typeof templates)[number];
