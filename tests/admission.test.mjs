import { test } from "node:test";
import assert from "node:assert/strict";
import { admissionSchema } from "../src/lib/admission.ts";
const valid={division:"chess",name:"Test Learner",dob:"2015-01-01",school:"Test School",grade:"6",guardian:"Test Guardian",relationship:"Parent",phone:"0771234567",email:"",town:"Test Town",interest:"Beginner chess",preferredTime:"",notes:"",consent:true,website:""};
test("accepts a complete enquiry with optional email omitted",()=>assert.equal(admissionSchema.safeParse(valid).success,true));
test("rejects a future birth date",()=>assert.equal(admissionSchema.safeParse({...valid,dob:"2999-01-01"}).success,false));
test("requires guardian acknowledgement",()=>assert.equal(admissionSchema.safeParse({...valid,consent:false}).success,false));
test("rejects honeypot submissions",()=>assert.equal(admissionSchema.safeParse({...valid,website:"spam"}).success,false));
test("rejects invalid division and contact",()=>assert.equal(admissionSchema.safeParse({...valid,division:"other",phone:"bad"}).success,false));
