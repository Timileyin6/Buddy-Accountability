/**
 * One line under a form: an error (Sign out red, announced to screen readers) or a notice
 * ("Check your email…"). The designs draw no error state, so it uses existing colours only.
 */
export function FormMessage({ error, notice }: { error?: string; notice?: string }) {
  if (error) {
    return (
      <p role="alert" className="text-13 text-sign-out">
        {error}
      </p>
    );
  }
  if (notice) {
    return (
      <p role="status" className="text-13 text-secondary">
        {notice}
      </p>
    );
  }
  return null;
}
