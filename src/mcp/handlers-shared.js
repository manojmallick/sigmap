'use strict';

const path = require('path');

const CONTEXT_FILE = path.join('.github', 'copilot-instructions.md');

const CONTEXT_COLD_FILE = path.join('.github', 'context-cold.md');

module.exports = { CONTEXT_COLD_FILE, CONTEXT_FILE };
