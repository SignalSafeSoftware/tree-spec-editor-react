import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import failOnConsole from 'vitest-fail-on-console';

failOnConsole();

afterEach(() => { vi.unstubAllGlobals(); cleanup(); vi.restoreAllMocks(); });
