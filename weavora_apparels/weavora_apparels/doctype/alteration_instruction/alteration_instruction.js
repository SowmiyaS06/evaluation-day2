// Copyright (c) 2026, Sowmiya and contributors
// For license information, please see license.txt

// frappe.ui.form.on("Alteration Instruction", {
// 	refresh(frm) {

// 	},
// });
frappe.ui.form.on("Alteration Instruction", {

    refresh(frm) {

        frm.add_custom_button(__("Generate AI Instructions"), function () {

            if (!frm.doc.customer || !frm.doc.garment) {
                frappe.msgprint("Please select a customer and garment.");
                return;
            }

            if (!frm.doc.customer_request?.trim()) {
                frappe.msgprint("Please enter the customer request.");
                return;
            }

            frappe.call({
                method: "weavora_apparels.weavora_apparels.doctype.alteration_instruction.alteration_instruction.generate_instructions",

                args: {
                    customer_request: frm.doc.customer_request
                },

                freeze: true,
                freeze_message: __("Generating AI instructions..."),

                callback(r) {
                    if (r.message) {

                        frm.set_value("generated_instructions", r.message);
                        frm.set_value("review_confirmed", 0);

                        frappe.show_alert({
                            message: __("AI instructions generated successfully"),
                            indicator: "green"
                        });
                    }
                }
            });

        }).addClass("btn-primary");
    },

    customer_request(frm) {
        frm.set_value("generated_instructions", "");
        frm.set_value("review_confirmed", 0);
    },

    generated_instructions(frm) {
        frm.set_value("review_confirmed", 0);
    },

    customer(frm) {
        frm.set_value("review_confirmed", 0);
    },

    garment(frm) {
        frm.set_value("review_confirmed", 0);
    }

});
frappe.ui.form.on("Alteration Instruction", {

    refresh(frm) {

        if (frm.is_new()) {
            return;
        }

        const method =
            "weavora_apparels.weavora_apparels.doctype.alteration_instruction.alteration_instruction.";

        // Create QC Task
        if (!frm.doc.alteration_task && frm.perm[0].write) {

            frm.add_custom_button(__("Create QC Task"), function () {

                if (frm.is_dirty()) {
                    frappe.msgprint("Please save the document first.");
                    return;
                }

                if (!frm.doc.serial_no) {
                    frappe.msgprint("Please select a Serial No.");
                    return;
                }

                frappe.call({
                    method: method + "create_qc_task",

                    args: {
                        name: frm.doc.name
                    },

                    freeze: true,
                    freeze_message: __("Creating QC Task..."),

                    callback(r) {
                        if (r.message) {

                            frappe.msgprint(
                                "QC Task created and assigned to QC Inspector: "
                                + r.message
                            );

                            frm.reload_doc();
                        }
                    }
                });

            }).addClass("btn-primary");
        }

        // QC Approval and Rejection
        if (
            frm.doc.alteration_task &&
            frm.doc.reversibility_status === "Pending" &&
            frappe.session.user === "qc@example.com"
        ) {

            function record_decision(decision) {

                frappe.prompt([
                    {
                        label: "QC Remarks",
                        fieldname: "remarks",
                        fieldtype: "Small Text",
                        reqd: 1
                    }
                ],

                function(values) {

                    frappe.call({
                        method: method + "qc_decision",

                        args: {
                            name: frm.doc.name,
                            decision: decision,
                            remarks: values.remarks
                        },

                        freeze: true,

                        callback(r) {

                            if (r.message === "Approved") {
                                frappe.msgprint(
                                    "Alteration approved and assigned to Tailor."
                                );
                            }

                            if (r.message === "Rejected") {
                                frappe.msgprint(
                                    "Alteration rejected and task cancelled."
                                );
                            }

                            frm.reload_doc();
                        }
                    });

                },

                "QC Reversibility Inspection",
                "Confirm " + decision);
            }

            frm.add_custom_button(
                __("Approve and Assign Tailor"),
                function () {
                    record_decision("Approved");
                }
            ).addClass("btn-success");

            frm.add_custom_button(
                __("Reject Alteration"),
                function () {
                    record_decision("Rejected");
                }
            ).addClass("btn-danger");
        }

        // Display current status
        if (frm.doc.alteration_task) {

            let status = frm.doc.reversibility_status;

            let color = {
                "Pending": "orange",
                "Approved": "green",
                "Rejected": "red"
            };

            frm.dashboard.set_headline_alert(
                "QC Reversibility Status: " + status,
                color[status]
            );
        }
    },

    serial_no(frm) {
        frm.set_value("review_confirmed", 0);
    }

});
