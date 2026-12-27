import { Box, Text, useInput } from "ink"
import React from "react"

import type { PermissionRequest } from "../../types/tool.ts"
import { tildeCwd } from "./Banner.tsx"
import { changePreview, DiffView, MAX_DIFF_LINES } from "./Diff.tsx"
import { theme } from "../theme.ts"

export interface PermissionDialogProps {
  request: PermissionRequest
  scope?: string[]
}

/** Glyph + color summarizing the action kind (write/edit = mutate, bash = shell, etc.). */
function actionKind(tool: string): { glyph: string; color: string; word: string } {
  switch (tool) {
    case "bash":
      return { glyph: "$", color: theme.warning, word: "run command" }
    case "write":
    case "edit":
      return { glyph: "✎", color: theme.warning, word: "edit file" }
    case "task":
      return { glyph: "▹", color: theme.warning, word: "spawn subagent" }
    default:
      return { glyph: "?", color: theme.warning, word: tool }
  }
}

/** Format args as indented JSON, truncated to ~8 lines. */
function formatArgs(args: Record<string, unknown>): string {
  let json: string
  try {
    json = JSON.stringify(args, null, 2)
  } catch {
    json = String(args)
  }
  const lines = json.split("\n")
  if (lines.length <= 8) return json
  return lines.slice(0, 8).join("\n") + `\n… (+${lines.length - 8} more lines)`
}

/** The primary subject (path or command) for dim code-style display. */
function subjectOf(request: PermissionRequest): string | undefined {
  const { args } = request
  const v = args["command"] ?? args["filePath"] ?? args["path"]
  return typeof v === "string" ? v : undefined
}

/** Make control sequences visible instead of letting them rewrite the question. */
function literal(text: string): string {
  return text.replace(/[\p{Cc}\p{Cf}]/gu, c => "\\u{" + c.codePointAt(0)!.toString(16) + "}")
}

export function PermissionDialog({ request, scope }: PermissionDialogProps): React.ReactElement {
  const kind = actionKind(request.tool)
  const subject = subjectOf(request)
  const title = subject && request.args.filePath === subject ? request.title.replace(subject, () => tildeCwd(subject)) : request.title
  const sameFile = request.args.filePath && scope?.length === 1 && scope[0] === subject
  const preview = changePreview(request.tool, request.args)
  const [expanded, setExpanded] = React.useState(false)
  useInput((input, key) => {
    if (key.ctrl && input === "o") setExpanded(open => !open)
  })
  const extra = Object.fromEntries(Object.entries(request.args).filter(([name]) =>
    !["command", "filePath", "path"].includes(name) &&
    !(preview && ["content", "oldString", "newString", "edits"].includes(name))))
  const all = Array.isArray(request.args.edits) && request.args.edits.some(edit => edit?.replaceAll)
  return (
    <Box flexDirection="column" borderStyle="single" borderColor={kind.color} paddingX={1} width="100%">
      <Box gap={1}>
        <Text bold color={kind.color}>{kind.glyph} {kind.word}</Text>
        {kind.word !== request.tool && !kind.word.startsWith(request.tool + " ") && <Text color={theme.muted}>{request.tool}</Text>}
        <Box flexGrow={1} justifyContent="flex-end">
          <Text color={theme.warning}>awaiting approval</Text>
        </Box>
      </Box>
      {request.title !== subject && <Text bold>{literal(title)}</Text>}
      {subject && (!request.title.includes(subject) || request.title === subject) ?
        <Text bold color={theme.accent}>{literal(subject)}</Text> : null}
      {preview && <Box flexDirection="column" marginTop={1}>
        {all && <Text color={theme.warning}>Includes replace-all edits</Text>}
        {request.tool === "write" && <Text color={theme.warning}>Proposed file contents · full write</Text>}
        <DiffView text={preview} max={expanded ? MAX_DIFF_LINES : 6} />
        {preview.split("\n").length > 6 && <Text color={theme.muted}>ctrl+o {expanded ? "collapse" : "expand"} preview</Text>}
      </Box>}
      {Object.keys(extra).length > 0 && (
        <Text color={theme.muted}>args: {JSON.stringify(extra).length < 96 ? JSON.stringify(extra) : formatArgs(extra)}</Text>
      )}
      {scope?.length ? (
        <Text><Text color={theme.muted}>Matching this turn · </Text>{sameFile ? "this file" : literal(scope.join(" · "))}</Text>
      ) : null}
      <Box gap={2} marginTop={1} flexWrap="wrap">
        <Text color={theme.success} bold>[a] allow once</Text>
        <Text color={theme.accent}>[l] allow matching</Text>
        <Text color={theme.error}>[d] deny</Text>
        <Text color={theme.muted}>esc deny</Text>
      </Box>
    </Box>
  )
}
