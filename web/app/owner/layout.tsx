// Each owner page checks the role itself (requireRole), because /owner/claim is open
// to signed-in students: claiming a listing turns them into an owner.
export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>;
}
