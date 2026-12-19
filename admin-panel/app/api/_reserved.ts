// Part 1 serves local preview data. Feature milestones replace these handlers.
export function unavailable() {
  return Response.json(
    { error: "This feature is unavailable in the local preview." },
    { status: 501 },
  );
}
