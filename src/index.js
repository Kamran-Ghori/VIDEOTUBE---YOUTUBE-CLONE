import dotenv from "dotenv"
dotenv.config({
    path: './.env'
})
import connect_db from "./db/index.js";
import app from "./app.js"

connect_db()
connect_db()
.then(() => {
    app.listen(process.env.PORT || 8000, () => {
        console.log("================================");
        console.log("BACKEND SERVER STARTED");
        console.log("PORT:", process.env.PORT || 8000);
        console.log("================================");
    });
})
.catch((err) => {
    console.log("MONGO DB CONNECTION FAILED", err);
});
