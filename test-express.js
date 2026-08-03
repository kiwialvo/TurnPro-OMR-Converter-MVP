const express = require('express');
const app = express();
app.get('/', (req, res, next) => next(new Error('Test error')));
app.listen(3001, () => console.log('started'));
