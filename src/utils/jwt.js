const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "koperasikita-dev-secret";
const JWT_EXPIRES = process.env.JWT_EXPIRES || "8h";

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      peran: user.peran,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

module.exports = { signToken, verifyToken };
