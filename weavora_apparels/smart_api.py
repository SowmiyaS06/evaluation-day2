import frappe

from weavora_apparels.rental import COMPANY, get_recovery


RENTAL_WH = "FG Rental Garments - WRPL"
RENTED_WH = "Rented Out Garments - WRPL"
MAINTENANCE_WH = "Maintenance Warehouse - WRPL"
SECONDS_WH = "Seconds Sale - WRPL"


def check_access():

    frappe.only_for(["Rental Manager", "System Manager"])

    if not frappe.has_permission("Serial No", "read"):
        frappe.throw(
            "You do not have permission to view garments.",
            frappe.PermissionError
        )


def get_garment_status(garment):

    warehouse = garment.get("warehouse")
    condition = garment.get("custom_physical_condition")
    lifecycle = garment.get("custom_rental_lifecycle_status")

    if warehouse == SECONDS_WH:
        return "Seconds Sale"

    if lifecycle == "Approved for Retirement":
        return "Retirement Approved"

    if lifecycle == "Pending Review":
        return "Pending Review"

    if condition in ["Severely Damaged", "Irreparable"]:
        return "Damaged"

    if warehouse == RENTED_WH:
        return "Rented"

    if warehouse == MAINTENANCE_WH:
        return "Maintenance"

    if warehouse == RENTAL_WH and garment.status == "Active":
        return "Rental Stock"

    return "Other"


@frappe.whitelist()
def get_dashboard():

    check_access()

    items = frappe.get_list(
        "Item",
        filters={"item_group": "Rental Garments"},
        pluck="name",
        limit_page_length=0
    )

    garments = []

    if items:

        garments = frappe.get_list(
            "Serial No",
            filters={
                "company": COMPANY,
                "item_code": ["in", items]
            },
            fields=[
                "name",
                "item_code",
                "warehouse",
                "status",
                "custom_physical_condition",
                "custom_rental_lifecycle_status",
                "custom_retirement_decision",
                "custom_review_reason"
            ],
            order_by="name asc",
            limit_page_length=0
        )

    stats = {
        "total": len(garments),
        "rental_stock": 0,
        "rented": 0,
        "maintenance": 0,
        "retirement": 0,
        "pending_review": 0,
        "damaged": 0,
        "alterations": None
    }

    records = []
    exceptions = []

    for g in garments:

        status = get_garment_status(g)

        condition = (
            g.custom_physical_condition or "Not Assessed"
        )

        lifecycle = (
            g.custom_rental_lifecycle_status or "Not Recorded"
        )

        if status == "Rental Stock":
            stats["rental_stock"] += 1

        if g.warehouse == RENTED_WH:
            stats["rented"] += 1

        if g.warehouse == MAINTENANCE_WH:
            stats["maintenance"] += 1

        if lifecycle == "Approved for Retirement":
            stats["retirement"] += 1

        if lifecycle == "Pending Review":

            stats["pending_review"] += 1

            exceptions.append({
                "serial_no": g.name,
                "type": "Retirement Review",
                "severity": "Medium",
                "reason": "Retirement decision is pending.",
                "action": "Review the retirement request."
            })

        if condition in ["Severely Damaged", "Irreparable"]:

            stats["damaged"] += 1

            exceptions.append({
                "serial_no": g.name,
                "type": "Physical Damage",
                "severity": "High",
                "reason": f"Condition recorded as {condition}.",
                "action": (
                    "Inspect the garment before further rental."
                )
            })

        if (
            lifecycle == "Approved for Retirement"
            and g.warehouse == RENTAL_WH
        ):

            exceptions.append({
                "serial_no": g.name,
                "type": "Retirement Transfer Pending",
                "severity": "High",
                "reason": (
                    "Approved garment remains in rental stock."
                ),
                "action": "Verify the approved transfer."
            })

        records.append({
            "serial_no": g.name,
            "item_code": g.item_code,
            "warehouse": g.warehouse or "Unassigned",
            "status": status,
            "condition": condition,
            "lifecycle": lifecycle,
            "decision": g.custom_retirement_decision or "",
            "review_reason": g.custom_review_reason or ""
        })

    if frappe.has_permission("Alteration Instruction", "read"):

        alterations = frappe.get_list(
            "Alteration Instruction",
            fields=["name"],
            limit_page_length=0
        )

        stats["alterations"] = len(alterations)

    return {
        "company": COMPANY,
        "user": frappe.session.user,
        "stats": stats,
        "garments": records,
        "exceptions": exceptions,
        "ai_configured": bool(
            frappe.conf.get("gemini_api_key")
            and frappe.conf.get("gemini_model")
        )
    }


@frappe.whitelist()
def rental_recovery(serial_no, start=None, end=None):

    check_access()

    if not isinstance(serial_no, str) or not serial_no.strip():
        frappe.throw("Select a valid garment.")

    return get_recovery(
        serial_no.strip(),
        start or None,
        end or None
    )


@frappe.whitelist()
def get_alterations():

    if not frappe.has_permission("Alteration Instruction", "read"):
        frappe.throw(
            "Not permitted to view alterations.",
            frappe.PermissionError
        )

    return frappe.get_list(
        "Alteration Instruction",
        fields=[
            "name",
            "customer",
            "garment",
            "serial_no",
            "customer_request",
            "generated_instructions",
            "review_confirmed",
            "reversibility_status",
            "alteration_task",
            "modified"
        ],
        order_by="modified desc",
        limit_page_length=50
    )
