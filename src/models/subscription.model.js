import mongoose, { Schema } from "mongoose";
import { User } from "./user.model";

const subscription_schema = mongoose.Schema({
    subscribers:[{
        type:Schema.Types.ObjectId,
        ref:User
    }
    ],
    channel:{
        type:String,
        required:true
    }
},{timestamps:true})

export default Subscription=mongoose.model('Subscription',subscription_schema);