const app = require("./app");
const http = require("http");
const socketServer = require("./services/socketServer");

const port = process.env.PORT || 3006;
http.globalAgent.maxSockets = 30;
const server = app.listen(port, () => {
  console.log(`Listening: http://localhost:${port}`);
});
server.setTimeout(600000);

socketServer.init(server);
