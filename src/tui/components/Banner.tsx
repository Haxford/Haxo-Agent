import { Box, Text } from "ink"
import React from "react"

import { APP_VERSION } from "../../providers/attribution.ts"
import { theme } from "../theme.ts"

export const VERSION = APP_VERSION

// Keep the static header height in sync with bottomPadding.
export const HEADER_LINES = 3

/** Replace a leading home directory with `~`, so the footer cwd stays readable. */
export function tildeCwd(
  cwd: string,
  home: string | undefined = process.env["HOME"],
): string {
  if (home === undefined || home.length === 0) return cwd
  if (cwd === home) return "~"
  const prefix = home.endsWith("/") ? home : `${home}/`
  return cwd.startsWith(prefix) ? `~/${cwd.slice(prefix.length)}` : cwd
}

// Half blocks keep the letterforms on the terminal cell grid.
const mark = [
  "██    ██   ▄████▄   ▀██  ██▀   ▄████▄ ",
  "██▄▄▄▄██  ██▀  ▀██    ████    ██▀  ▀██",
  "██▀▀▀▀██  ████████    ████    ██▄  ▄██",
  "██    ██  ██    ██  ▄██  ██▄   ▀████▀ ",
]
export const LARGE_HEADER_LINES = HEADER_LINES + mark.length

export function Banner({ large = false }: { large?: boolean }): React.ReactElement {
  return (
    <Box flexDirection="column" alignItems="center">
      {large && mark.map((line, i) => (
        <Text key={line} bold color={i < 2 ? theme.user : theme.toolIcon}>
          {line.slice(0, 8)}
          <Text color={i < 2 ? theme.accent : theme.success}>{line.slice(8, 18)}</Text>
          <Text color={theme.text}>{line.slice(18, 28)}</Text>
          <Text color={i < 2 ? theme.toolIcon : theme.accent}>{line.slice(28)}</Text>
        </Text>
      ))}
      <Text bold color={theme.accent}>{"haxo v"}{VERSION}</Text>
      <Text wrap="truncate-end">
        <Text color={theme.accent}>/models</Text>{" choose   "}
        <Text color={theme.accent}>/sessions</Text>{" resume   "}
        <Text color={theme.accent}>/help</Text>{" keys"}
      </Text>
      <Text dimColor wrap="truncate-end">esc interrupt · ctrl+c twice quit</Text>
    </Box>
  )
}
