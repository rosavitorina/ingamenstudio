const http = require('node:http');
http.createServer((_, r) => { r.setHeader('content-type', 'text/html'); r.end('<h1>App npm</h1>'); }).listen(process.env.PORT);
