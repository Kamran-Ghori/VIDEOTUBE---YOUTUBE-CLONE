class ApiError extends Error{
    constructor(statusCode = 500, message="Something went wrong", errors=[], stack="" ){
       super(message);
        this.name = "ApiError";
        this.statusCode = Number.isInteger(statusCode) && statusCode >= 400 ? statusCode : 500;
        this.errors = Array.isArray(errors) ? errors : [errors];
        this.data=null;
        this.success=false;
        
        if(stack){
            this.stack = stack;
        }else{
            Error.captureStackTrace(this,this.constructor);
        }
    }      
}

export default ApiError;