import jwt from "jsonwebtoken"
export const getToken = (userId, version = 0) =>
  jwt.sign({ userId, version }, process.env.JWT_SECRET, { algorithm: "HS256", expiresIn: "7d" })
