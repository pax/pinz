// Content script entry. The import order matters: the prelude sets the config before main.js reads it.
import './prelude.js';
import '../src/main.js';
