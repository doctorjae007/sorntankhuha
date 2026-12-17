// คัดลอก dist/index.html ไปเป็น apps_script/index.html
import { copyFileSync, statSync } from 'node:fs';
copyFileSync('dist/index.html', 'apps_script/index.html');
console.log(`apps_script/index.html (${Math.round(statSync('apps_script/index.html').size / 1024)} KB)`);
