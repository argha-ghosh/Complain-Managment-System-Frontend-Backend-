import * as fs from 'fs';
import { applyTestEnv, TEST_UPLOAD_ROOT } from './test-env';

applyTestEnv();
// Multer writes to ./uploads/..., relative to the working folder
fs.mkdirSync(TEST_UPLOAD_ROOT, { recursive: true });
process.chdir(TEST_UPLOAD_ROOT);
