const Anthropic = require('@anthropic-ai/sdk');

const EDITABLE_FILES = [
  'index.html',
  'about.html',
  'contact.html',
  'quality.html',
  'style.css',
  'script.js',
];

const GITHUB_OWNER = process.env.GITHUB_OWNER || 'Mukim88';
const GITHUB_REPO = process.env.GITHUB_REPO || 'heisshunger.diplomarbeit';
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'main';

async function githubRequest(path, options = {}) {
  const res = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...options.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub API ${options.method || 'GET'} ${path} -> ${res.status}: ${body}`);
  }
  return res.json();
}

async function fetchFile(filePath) {
  const data = await githubRequest(`/contents/${filePath}?ref=${GITHUB_BRANCH}`);
  return {
    content: Buffer.from(data.content, 'base64').toString('utf-8'),
    sha: data.sha,
  };
}

async function commitFile(filePath, newContent, commitMessage) {
  const { sha } = await fetchFile(filePath);
  await githubRequest(`/contents/${filePath}`, {
    method: 'PUT',
    body: JSON.stringify({
      message: commitMessage,
      content: Buffer.from(newContent, 'utf-8').toString('base64'),
      sha,
      branch: GITHUB_BRANCH,
    }),
  });
}

async function proposeChanges(instruction) {
  const files = await Promise.all(
    EDITABLE_FILES.map(async (path) => ({ path, ...(await fetchFile(path)) }))
  );

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const fileBlock = files
    .map((f) => `--- ${f.path} ---\n${f.content}`)
    .join('\n\n');

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-5',
    max_tokens: 8000,
    system:
      'Du bearbeitest den Quellcode der statischen Restaurant-Website "HEISSHUNGER" ' +
      '(Smashburger-Laden in Bruck an der Leitha). Der Geschäftsführer gibt dir per ' +
      'Telefonanruf eine Anweisung, was auf der Website geändert werden soll. ' +
      'Du bekommst den aktuellen Inhalt aller bearbeitbaren Dateien. Ändere nur, was ' +
      'für die Anweisung nötig ist, lass alles andere unverändert. Gib für jede ' +
      'geänderte Datei den VOLLSTÄNDIGEN neuen Dateiinhalt zurück (keinen Diff). ' +
      'Achte auf valides HTML/CSS/JS und behalte Stil und Struktur der bestehenden ' +
      'Seite bei. Antworte ausschließlich über das Werkzeug propose_changes.',
    tools: [
      {
        name: 'propose_changes',
        description: 'Reicht die geänderten Dateien und eine kurze Zusammenfassung ein.',
        input_schema: {
          type: 'object',
          properties: {
            changes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  path: { type: 'string', enum: EDITABLE_FILES },
                  content: { type: 'string' },
                },
                required: ['path', 'content'],
              },
            },
            summary: {
              type: 'string',
              description: 'Kurze, gesprochene Zusammenfassung für den Anrufer, was geändert wurde.',
            },
          },
          required: ['changes', 'summary'],
        },
      },
    ],
    tool_choice: { type: 'tool', name: 'propose_changes' },
    messages: [
      {
        role: 'user',
        content: `Anweisung vom Geschäftsführer: "${instruction}"\n\nAktuelle Dateien:\n\n${fileBlock}`,
      },
    ],
  });

  const toolUse = response.content.find((block) => block.type === 'tool_use');
  if (!toolUse) throw new Error('Claude hat keine Änderung vorgeschlagen.');

  const { changes, summary } = toolUse.input;
  const validChanges = (changes || []).filter((c) => EDITABLE_FILES.includes(c.path));

  for (const change of validChanges) {
    await commitFile(change.path, change.content, `Anruf-Änderung: ${instruction.slice(0, 60)}`);
  }

  const changedList = validChanges.map((c) => c.path).join(', ') || 'keine Datei';
  return `${summary} (geändert: ${changedList})`;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (req.headers['x-webhook-secret'] !== process.env.VAPI_WEBHOOK_SECRET) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const toolCallList = req.body?.message?.toolCallList || [];
  const fallbackInstruction = req.body?.instruction;

  const calls = toolCallList.length
    ? toolCallList
    : fallbackInstruction
    ? [{ id: 'manual-test', name: 'apply_website_change', arguments: { instruction: fallbackInstruction } }]
    : [];

  if (!calls.length) {
    res.status(400).json({ error: 'No tool call found in request body' });
    return;
  }

  const results = [];
  for (const call of calls) {
    const instruction = call.arguments?.instruction;
    try {
      if (!instruction) throw new Error('Kein "instruction"-Parameter erhalten.');
      const result = await proposeChanges(instruction);
      results.push({ toolCallId: call.id, result });
    } catch (err) {
      results.push({ toolCallId: call.id, result: `Fehler bei der Änderung: ${err.message}` });
    }
  }

  res.status(200).json({ results });
};
