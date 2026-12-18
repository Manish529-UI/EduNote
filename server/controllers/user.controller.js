export function getCurrentUser(req, res) {
  const { _id, name, email, createdAt, credits } = req.user
  res
    .vary("Authorization")
    .set("Cache-Control", "private, no-cache, must-revalidate")
    .json({ _id, name, email, createdAt, credits, isCreditAvailable: credits >= 10 })
}
