frappe.ui.form.on("Task", {

    refresh(frm) {

        if (frm.is_new()) return;

        const user = frappe.session.user;

        if (!["tailor@example.com", "qc@example.com"].includes(user)) {
            return;
        }

        const method =
            "weavora_apparels.weavora_apparels.doctype.alteration_instruction.alteration_instruction.";

        frappe.call({
            method: method + "is_alteration_task",

            args: {
                task_name: frm.doc.name
            },

            callback(r) {

                if (!r.message) return;

                frm.set_df_property("status", "read_only", 1);

                function update_status(action, remarks = "") {

                    if (frm.is_dirty()) {
                        frappe.msgprint("Please save your changes first.");
                        return;
                    }

                    frappe.call({
                        method: method + "final_qc_action",

                        args: {
                            task_name: frm.doc.name,
                            action: action,
                            remarks: remarks
                        },

                        freeze: true,
                        freeze_message: __("Updating alteration workflow..."),

                        callback(res) {

                            if (res.message) {

                                frappe.show_alert({
                                    message: "Task status: " + res.message,
                                    indicator: "green"
                                });

                                frm.reload_doc();
                            }
                        }
                    });
                }

                // Tailor action
                if (
                    user === "tailor@example.com" &&
                    frm.doc.status === "Working"
                ) {

                    frm.add_custom_button(
                        __("Send for Final QC"),
                        function () {

                            frappe.confirm(
                                "Have you completed the approved alterations?",
                                function () {
                                    update_status("Send for QC");
                                }
                            );

                        }
                    ).addClass("btn-primary");
                }

                // QC Inspector actions
                if (
                    user === "qc@example.com" &&
                    frm.doc.status === "Pending Review"
                ) {

                    function review(action) {

                        frappe.prompt([
                            {
                                label: "Final QC Remarks",
                                fieldname: "remarks",
                                fieldtype: "Small Text",
                                reqd: 1
                            }
                        ],

                        function (values) {
                            update_status(action, values.remarks);
                        },

                        "Final Quality Inspection",
                        action);
                    }

                    frm.add_custom_button(
                        __("Approve Final QC"),
                        function () {
                            review("Approve");
                        }
                    ).addClass("btn-success");

                    frm.add_custom_button(
                        __("Request Rework"),
                        function () {
                            review("Rework");
                        }
                    ).addClass("btn-danger");
                }
            }
        });
    }
});
