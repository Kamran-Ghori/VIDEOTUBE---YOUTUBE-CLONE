import express from "express"
const app = express();
import cors from "cors"
import cookie_parser from "cookie-parser"
export default app;



app.use(cors({
    origin:process.env.CORS_ORIGIN,
    credentials: true
}));
app.use(express.json({limit:"16kb" }));
app.use(express.urlencoded({extended:true , limit:"16kb" }));
app.use(express.static("public"));
app.use(cookie_parser());


import router from "./routes/user.routes.js";

app.use("/users",router);