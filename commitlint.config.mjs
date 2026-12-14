export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "body-empty": [2, "always"],
    "footer-empty": [2, "always"],
  },
  ignores: [(message) => message.includes("dependabot[bot]")],
}
