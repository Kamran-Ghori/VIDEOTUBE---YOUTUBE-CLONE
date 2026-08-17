import mongoose from "mongoose" 
import { DB_NAME } from "../constants.js"

const connect_db = async ()=>{
    try {
        const connection_instance=await mongoose.connect(`${process.env.MONGO_DB_URI}/${DB_NAME}`);
        console.log(connection_instance.connection.host);
        return;
    } catch (error) {
        console.log("MONGO DB CONNECTION FAILED: ", error);
        process.exit(1);
        
    }
}

export default connect_db;