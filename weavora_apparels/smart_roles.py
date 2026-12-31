import frappe

from weavora_apparels.rental import COMPANY
from weavora_apparels.smart_api import (
    get_dashboard,
    get_garment_status
)


def get_user_role():

    user = frappe.session.user
    roles = frappe.get_roles()

    if user == "Guest":
        frappe.throw("Login required.", frappe.PermissionError)

    if user == "Administrator" or "System Manager" in roles:
        return "Administrator"

    for role in [
        "Rental Manager",
        "Retail Manager",
        "QC Inspector",
        "Tailor"
    ]:
        if role in roles:
            return role

    frappe.throw(
        "You do not have access to Weavora Smart Operations.",
        frappe.PermissionError
    )


def get_modules(role):

    modules = {

        "Administrator": [
            "overview",
            "garments",
            "rental",
            "alterations",
            "tasks",
            "insights",
            "reports"
        ],

        "Rental Manager": [
            "overview",
            "garments",
            "rental",
            "insights",
            "reports"
        ],

        "Retail Manager": [
            "overview",
            "garments",
            "alterations",
            "insights"
        ],

        "QC Inspector": [
            "overview",
            "tasks",
            "garments",
            "insights"
        ],

        "Tailor": [
            "overview",
            "tasks"
        ]
    }

    allowed = modules.get(role, [])

    if not frappe.has_permission(
        "Alteration Instruction", "create"
    ):
        allowed = [
            item for item in allowed
            if item != "alterations"
        ]

    return allowed


def get_operational_garments():

    if not frappe.has_permission("Serial No", "read"):
        return []

    if not frappe.has_permission("Item", "read"):
        return []

    items = frappe.get_list(
        "Item",
        filters={"item_group": "Rental Garments"},
        pluck="name",
        limit_page_length=0
    )

    if not items:
        return []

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
            "custom_rental_lifecycle_status"
        ],
        order_by="name asc",
        limit_page_length=0
    )

    return [
        {
            "serial_no": g.name,
            "item_code": g.item_code,
            "warehouse": g.warehouse or "Unassigned",
            "status": get_garment_status(g),
            "condition": (
                g.custom_physical_condition or "Not Assessed"
            ),
            "lifecycle": (
                g.custom_rental_lifecycle_status or "Not Recorded"
            )
        }
        for g in garments
    ]


def get_assigned_tasks(role):

    if role not in [
        "Administrator",
        "QC Inspector",
        "Tailor"
    ]:
        return []

    filters = {
        "reference_type": "Task",
        "status": ["in", ["Open", "Closed"]]
    }

    if role != "Administrator":
        filters["allocated_to"] = frappe.session.user

    assignments = frappe.get_list(
        "ToDo",
        filters=filters,
        fields=[
            "reference_name",
            "allocated_to",
            "status",
            "modified"
        ],
        order_by="modified desc",
        limit_page_length=0
    )

    tasks = []
    seen = set()

    for assignment in assignments:

        name = assignment.reference_name

        if not name or name in seen:
            continue

        if not frappe.db.exists("Task", name):
            continue

        task = frappe.get_doc("Task", name)

        if not task.has_permission("read"):
            continue

        # Only include Tasks linked to alterations.
        linked = frappe.db.exists(
            "Alteration Instruction",
            {"alteration_task": name}
        )

        if not linked:
            continue

        seen.add(name)

        tasks.append({
            "name": task.name,
            "subject": task.subject,
            "status": task.status,
            "priority": task.priority,
            "modified": task.modified,
            "assigned_to": assignment.allocated_to,
            "assignment_status": assignment.status
        })

    return tasks


def get_retail_alterations():

    if not frappe.has_permission(
        "Alteration Instruction", "read"
    ):
        return []

    return frappe.get_list(
        "Alteration Instruction",
        fields=[
            "name",
            "customer",
            "garment",
            "serial_no",
            "reversibility_status",
            "alteration_task",
            "modified"
        ],
        order_by="modified desc",
        limit_page_length=0
    )


@frappe.whitelist()
def get_workspace():

    role = get_user_role()

    user = frappe.session.user

    data = {
        "user": user,
        "full_name": frappe.utils.get_fullname(user),
        "role": role,
        "company": COMPANY,
        "modules": get_modules(role),
        "stats": {},
        "garments": [],
        "exceptions": [],
        "tasks": [],
        "alterations": [],
        "ai_configured": bool(
            frappe.conf.get("gemini_api_key")
            and frappe.conf.get("gemini_model")
        ),
        "last_updated": frappe.utils.now()
    }

    # Administrator and Rental Manager
    if role in ["Administrator", "Rental Manager"]:

        dashboard = get_dashboard()

        data["stats"] = dashboard["stats"]
        data["garments"] = dashboard["garments"]
        data["exceptions"] = dashboard["exceptions"]

    # Retail Manager and QC Inspector
    if role in ["Retail Manager", "QC Inspector"]:

        garments = get_operational_garments()

        data["garments"] = garments

        damaged = [
            g for g in garments
            if g["condition"] in [
                "Severely Damaged",
                "Irreparable"
            ]
        ]

        data["stats"] = {
            "total": len(garments),

            "rental_stock": sum(
                g["status"] == "Rental Stock"
                for g in garments
            ),

            "damaged": len(damaged),

            "maintenance": sum(
                g["status"] == "Maintenance"
                for g in garments
            )
        }

        data["exceptions"] = [
            {
                "serial_no": g["serial_no"],
                "type": "Physical Damage",
                "severity": "High",
                "reason": g["condition"],
                "action": "Arrange physical inspection."
            }
            for g in damaged
        ]

    # Retail alteration statistics
    if role in ["Administrator", "Retail Manager"]:

        alterations = get_retail_alterations()

        data["alterations"] = alterations

        data["stats"]["alterations"] = len(alterations)

        data["stats"]["qc_pending"] = sum(
            (a.reversibility_status or "Pending") == "Pending"
            for a in alterations
        )

        data["stats"]["qc_approved"] = sum(
            a.reversibility_status == "Approved"
            for a in alterations
        )

        data["stats"]["qc_rejected"] = sum(
            a.reversibility_status == "Rejected"
            for a in alterations
        )

    # Personal task statistics
    if role in ["Administrator", "QC Inspector", "Tailor"]:

        tasks = get_assigned_tasks(role)

        data["tasks"] = tasks

        data["stats"]["assigned_tasks"] = sum(
            t["assignment_status"] == "Open"
            for t in tasks
        )

        data["stats"]["working"] = sum(
            t["status"] == "Working"
            and t["assignment_status"] == "Open"
            for t in tasks
        )

        data["stats"]["pending_review_tasks"] = sum(
            t["status"] == "Pending Review"
            and t["assignment_status"] == "Open"
            for t in tasks
        )

        data["stats"]["completed_tasks"] = sum(
            t["status"] == "Completed"
            for t in tasks
        )



    data["alerts"] = build_smart_alerts(data)

    data["stats"]["alert_count"] = len(data["alerts"])

    data["stats"]["high_alerts"] = sum(
        a["severity"] == "High"
        for a in data["alerts"]
    )

    data["stats"]["medium_alerts"] = sum(
        a["severity"] == "Medium"
        for a in data["alerts"]
    )

    data["stats"]["low_alerts"] = sum(
        a["severity"] == "Low"
        for a in data["alerts"]
    )

    return data


# WEAVORA GLOBAL SEARCH

@frappe.whitelist()
def global_search(query):

    role = get_user_role()

    if not isinstance(query, str):
        frappe.throw("Invalid search request.")

    query = query.strip()

    if len(query) < 2:
        return []

    if len(query) > 80:
        frappe.throw("Search text is too long.")

    results = []

    keyword = query.casefold()

    def matches(*values):
        return any(
            keyword in str(value or "").casefold()
            for value in values
        )

    def add_result(category, name, title, subtitle, route=""):

        results.append({
            "category": category,
            "name": name,
            "title": title,
            "subtitle": subtitle,
            "route": route
        })

    managers = [
        "Administrator",
        "Rental Manager",
        "Retail Manager"
    ]

    # Garments and serial numbers

    if role in managers + ["QC Inspector"]:

        garments = get_operational_garments()

        item_codes = list({
            g["item_code"] for g in garments
        })

        item_names = {}

        if item_codes:

            items = frappe.get_list(
                "Item",
                filters={"name": ["in", item_codes]},
                fields=["name", "item_name"],
                limit_page_length=0
            )

            item_names = {
                item.name: item.item_name
                for item in items
            }

        garment_count = 0

        for g in garments:

            item_name = item_names.get(
                g["item_code"], ""
            )

            if matches(
                g["serial_no"],
                g["item_code"],
                item_name,
                g["condition"],
                g["warehouse"]
            ):

                add_result(
                    "Garments",
                    g["serial_no"],
                    g["serial_no"],
                    f"{item_name} · {g['status']}"
                )

                garment_count += 1

                if garment_count >= 8:
                    break

    # Customers

    if (
        role in ["Administrator", "Retail Manager"]
        and frappe.has_permission("Customer", "read")
    ):

        pattern = "%" + query + "%"

        customers = frappe.get_list(
            "Customer",
            or_filters=[
                ["name", "like", pattern],
                ["customer_name", "like", pattern]
            ],
            fields=["name", "customer_name"],
            limit_page_length=5
        )

        for customer in customers:

            if matches(customer.name, customer.customer_name):

                add_result(
                    "Customers",
                    customer.name,
                    customer.customer_name,
                    customer.name,
                    "/desk/selling/customer/"
                )

    # Rental-related sales transactions

    if role in managers:

        transaction_types = [
            (
                "Sales Invoice",
                "Rental Invoices",
                "/desk/accounts/sales-invoice/"
            ),
            (
                "Sales Order",
                "Rental Orders",
                "/desk/selling/sales-order/"
            )
        ]

        for dt, category, route in transaction_types:

            if not frappe.has_permission(dt, "read"):
                continue

            if not frappe.get_meta(dt).has_field("rental_garment"):
                continue

            pattern = "%" + query + "%"

            records = frappe.get_list(
                dt,
                filters={
                    "company": COMPANY,
                    "docstatus": 1,
                    "rental_garment": ["is", "set"]
                },
                or_filters=[
                    ["name", "like", pattern],
                    ["rental_garment", "like", pattern]
                ],
                fields=[
                    "name",
                    "rental_garment",
                    "status"
                ],
                limit_page_length=5
            )

            for row in records:

                if matches(row.name, row.rental_garment):

                    add_result(
                        category,
                        row.name,
                        row.name,
                        f"{row.rental_garment} · {row.status}",
                        route
                    )

    # Alteration Instructions

    if role in ["Administrator", "Retail Manager"]:

        alterations = get_retail_alterations()

        count = 0

        for a in alterations:

            if matches(
                a.name,
                a.customer,
                a.garment,
                a.serial_no
            ):

                add_result(
                    "Alterations",
                    a.name,
                    a.name,
                    f"{a.customer} · {a.serial_no or a.garment}",
                    "/desk/weavora-apparels/alteration-instruction/"
                )

                count += 1

                if count >= 5:
                    break

    # Assigned alteration tasks

    if role in [
        "Administrator",
        "QC Inspector",
        "Tailor"
    ]:

        tasks = get_assigned_tasks(role)

        count = 0

        for task in tasks:

            if matches(
                task["name"],
                task["subject"],
                task["status"]
            ):

                add_result(
                    "Tasks",
                    task["name"],
                    task["subject"],
                    f"{task['name']} · {task['status']}",
                    "/desk/projects/task/"
                )

                count += 1

                if count >= 5:
                    break

    return results



# GARMENT LIFECYCLE TIMELINE

@frappe.whitelist()
def garment_timeline(serial_no):

    from frappe.utils import get_datetime
    import re

    role = get_user_role()

    if role not in [
        "Administrator",
        "Rental Manager",
        "Retail Manager",
        "QC Inspector"
    ]:
        frappe.throw(
            "You cannot access garment history.",
            frappe.PermissionError
        )

    if not isinstance(serial_no, str) or not serial_no.strip():
        frappe.throw("Select a valid serial number.")

    serial_no = serial_no.strip()

    allowed = {
        g["serial_no"]
        for g in get_operational_garments()
    }

    if serial_no not in allowed:
        frappe.throw(
            "Garment unavailable or access denied.",
            frappe.PermissionError
        )

    serial = frappe.get_doc("Serial No", serial_no)

    serial.check_permission("read")

    events = []

    def add_event(date, title, description, category,
                  reference=None, doctype=None):

        if not date:
            return

        events.append({
            "date": str(get_datetime(date)),
            "title": title,
            "description": description,
            "category": category,
            "reference": reference,
            "doctype": doctype
        })

    # 1. Registration

    add_event(
        serial.creation,
        "Garment Registered",
        f"Serial number created for item {serial.item_code}.",
        "registration",
        serial.name,
        "Serial No"
    )

    # 2. Stock movement history

    if frappe.has_permission("Stock Ledger Entry", "read"):

        ledger = frappe.get_list(
            "Stock Ledger Entry",
            filters={
                "company": COMPANY,
                "item_code": serial.item_code,
                "is_cancelled": 0
            },
            fields=[
                "name",
                "posting_date",
                "posting_time",
                "warehouse",
                "actual_qty",
                "voucher_type",
                "voucher_no",
                "serial_no",
                "serial_and_batch_bundle"
            ],
            order_by="posting_date asc, posting_time asc",
            limit_page_length=0
        )

        for row in ledger:

            serials = [
                value.strip()
                for value in re.split(
                    r"[,\n]+",
                    row.serial_no or ""
                )
                if value.strip()
            ]

            matched = serial_no in serials

            if (
                not matched
                and row.serial_and_batch_bundle
                and frappe.has_permission(
                    "Serial and Batch Bundle", "read"
                )
            ):

                bundle = frappe.get_doc(
                    "Serial and Batch Bundle",
                    row.serial_and_batch_bundle
                )

                if bundle.has_permission("read"):

                    matched = any(
                        entry.serial_no == serial_no
                        for entry in bundle.entries
                    )

            if not matched:
                continue

            if not row.actual_qty:
                continue

            incoming = row.actual_qty > 0

            title = (
                "Stock Received"
                if incoming else "Stock Issued"
            )

            category = "stock"

            if incoming:

                if row.warehouse == "Rented Out Garments - WRPL":
                    title = "Moved to Rented-Out Warehouse"
                    category = "rental"

                elif row.warehouse == "Maintenance Warehouse - WRPL":
                    title = "Moved to Maintenance"
                    category = "maintenance"

                elif row.warehouse == "Seconds Sale - WRPL":
                    title = "Moved to Seconds Sale"
                    category = "retirement"

                elif row.warehouse == "FG Rental Garments - WRPL":
                    title = "Received into Rental Stock"

            direction = "Into" if incoming else "From"

            timestamp = (
                f"{row.posting_date} "
                f"{row.posting_time or '00:00:00'}"
            )

            add_event(
                timestamp,
                title,
                f"{direction} {row.warehouse}",
                category,
                row.voucher_no,
                row.voucher_type
            )

    # 3. Rental sales invoices

    if (
        role in [
            "Administrator",
            "Rental Manager",
            "Retail Manager"
        ]
        and frappe.has_permission("Sales Invoice", "read")
    ):

        invoices = frappe.get_list(
            "Sales Invoice",
            filters={
                "company": COMPANY,
                "rental_garment": serial_no,
                "docstatus": 1
            },
            fields=[
                "name",
                "posting_date",
                "posting_time",
                "status",
                "is_return"
            ],
            limit_page_length=0
        )

        for invoice in invoices:

            title = (
                "Rental Credit Note"
                if invoice.is_return
                else "Rental Invoice Raised"
            )

            timestamp = (
                f"{invoice.posting_date} "
                f"{invoice.posting_time or '00:00:00'}"
            )

            add_event(
                timestamp,
                title,
                f"Current invoice status: {invoice.status}",
                "invoice",
                invoice.name,
                "Sales Invoice"
            )

    # 4. Alteration history

    if frappe.has_permission(
        "Alteration Instruction", "read"
    ):

        alterations = frappe.get_list(
            "Alteration Instruction",
            filters={"serial_no": serial_no},
            fields=[
                "name",
                "creation",
                "reversibility_status",
                "alteration_task"
            ],
            limit_page_length=0
        )

        for alteration in alterations:

            add_event(
                alteration.creation,
                "Alteration Requested",
                "Current reversibility status: "
                + (alteration.reversibility_status or "Pending"),
                "alteration",
                alteration.name,
                "Alteration Instruction"
            )

            if (
                alteration.alteration_task
                and frappe.has_permission(
                    "Task",
                    "read",
                    doc=alteration.alteration_task
                )
            ):

                task = frappe.get_doc(
                    "Task",
                    alteration.alteration_task
                )

                add_event(
                    task.creation,
                    "Alteration Task Created",
                    f"Current task status: {task.status}",
                    "alteration",
                    task.name,
                    "Task"
                )

                if (
                    task.status == "Completed"
                    and task.get("completed_on")
                ):

                    add_event(
                        task.completed_on,
                        "Alteration Completed",
                        "The associated tailoring task was completed.",
                        "qc",
                        task.name,
                        "Task"
                    )

    # 5. Quality inspection history

    if frappe.has_permission(
        "Quality Inspection", "read"
    ):

        inspections = frappe.get_list(
            "Quality Inspection",
            filters={
                "item_serial_no": serial_no,
                "docstatus": 1
            },
            fields=[
                "name",
                "creation",
                "status",
                "inspection_type"
            ],
            limit_page_length=0
        )

        for inspection in inspections:

            add_event(
                inspection.creation,
                "Quality Inspection Recorded",
                f"{inspection.inspection_type} - {inspection.status}",
                "qc",
                inspection.name,
                "Quality Inspection"
            )

    # 6. Retirement approval

    if (
        serial.custom_rental_lifecycle_status
        == "Approved for Retirement"
        and serial.custom_approved_date__time
    ):

        decision = (
            serial.custom_retirement_decision
            or "Decision not recorded"
        )

        add_event(
            serial.custom_approved_date__time,
            "Retirement Approved",
            f"Retirement decision: {decision}",
            "retirement",
            serial.name,
            "Serial No"
        )

    events.sort(
        key=lambda event: get_datetime(event["date"]),
        reverse=True
    )

    return {
        "serial_no": serial_no,
        "item_code": serial.item_code,
        "current_warehouse": serial.warehouse,
        "physical_condition": (
            serial.custom_physical_condition or "Not Assessed"
        ),
        "lifecycle": (
            serial.custom_rental_lifecycle_status or "Not Recorded"
        ),
        "event_count": len(events),
        "events": events
    }



# WEAVORA SMART ALERTS

def build_smart_alerts(data):

    from frappe.utils import (
        today, getdate, date_diff, flt
    )

    role = data["role"]

    alerts = []
    seen = set()

    def add_alert(
        category,
        severity,
        reference,
        description,
        action,
        doctype,
        serial_no=""
    ):

        key = (category, reference)

        if key in seen:
            return

        seen.add(key)

        alerts.append({
            "type": category,
            "severity": severity,
            "reference": reference,
            "description": description,
            "action": action,
            "doctype": doctype,
            "serial_no": serial_no
        })


    # 1. Reuse existing garment exceptions

    for issue in data.get("exceptions", []):

        add_alert(
            issue["type"],
            issue["severity"],
            issue["serial_no"],
            issue["reason"],
            issue["action"],
            "Serial No",
            issue["serial_no"]
        )


    # 2. Missing retirement decisions

    if role in ["Administrator", "Rental Manager"]:

        for garment in data.get("garments", []):

            if (
                garment["lifecycle"] == "Approved for Retirement"
                and not garment.get("decision")
            ):

                add_alert(
                    "Retirement Decision Missing",
                    "Medium",
                    garment["serial_no"],
                    "Retirement is approved but the decision "
                    "has not been recorded.",
                    "Verify the retirement approval and disposition.",
                    "Serial No",
                    garment["serial_no"]
                )


    # 3. Overdue rental invoice payments

    if (
        role in [
            "Administrator",
            "Rental Manager",
            "Retail Manager"
        ]
        and frappe.has_permission("Sales Invoice", "read")
    ):

        invoices = frappe.get_list(
            "Sales Invoice",
            filters={
                "company": COMPANY,
                "docstatus": 1,
                "is_return": 0,
                "rental_garment": ["is", "set"],
                "outstanding_amount": [">", 0],
                "due_date": ["<", today()]
            },
            fields=[
                "name",
                "rental_garment",
                "due_date",
                "outstanding_amount",
                "currency"
            ],
            limit_page_length=0
        )

        for invoice in invoices:

            if not invoice.due_date:
                continue

            days = date_diff(
                today(),
                getdate(invoice.due_date)
            )

            amount = flt(invoice.outstanding_amount)

            if days <= 0 or amount <= 0:
                continue

            add_alert(
                "Overdue Rental Invoice",
                "High",
                invoice.name,
                f"Payment overdue by {days} day(s). "
                f"Outstanding: {invoice.currency} {amount:,.2f}. "
                f"Garment: {invoice.rental_garment}.",
                "Review the outstanding invoice and follow up "
                "on payment.",
                "Sales Invoice",
                invoice.rental_garment
            )


    # 4. Pending reversibility decisions

    if role in ["Administrator", "Retail Manager"]:

        for alteration in data.get("alterations", []):

            status = (
                alteration.reversibility_status or "Pending"
            )

            if status == "Pending":

                add_alert(
                    "Pending Reversibility Inspection",
                    "Medium",
                    alteration.name,
                    "The alteration request is awaiting "
                    "a reversibility decision.",
                    "Arrange QC inspection before tailoring.",
                    "Alteration Instruction",
                    alteration.serial_no or ""
                )


    # 5. Assigned QC and tailoring tasks

    for task in data.get("tasks", []):

        if task["assignment_status"] != "Open":
            continue

        if task["status"] == "Pending Review":

            add_alert(
                "Pending Final QC",
                "Medium",
                task["name"],
                task["subject"],
                "Inspect the completed alteration and "
                "approve or request rework.",
                "Task"
            )

        elif (
            task["status"] == "Open"
            and role == "QC Inspector"
        ):

            add_alert(
                "Pending Reversibility Inspection",
                "Medium",
                task["name"],
                task["subject"],
                "Inspect the garment for reversibility.",
                "Task"
            )

        elif (
            task["status"] == "Working"
            and role == "Tailor"
        ):

            add_alert(
                "Active Tailoring Assignment",
                "Low",
                task["name"],
                task["subject"],
                "Complete the approved alteration and "
                "send it for final QC.",
                "Task"
            )


    # 6. Unassessed rental stock

    if role in [
        "Administrator",
        "Rental Manager",
        "QC Inspector"
    ]:

        unassessed = [
            garment for garment in data.get("garments", [])
            if garment["condition"] == "Not Assessed"
            and garment["status"] == "Rental Stock"
        ]

        if unassessed:

            add_alert(
                "Physical Assessment Pending",
                "Low",
                "Rental Inventory",
                f"{len(unassessed)} rental stock garments "
                "have no recorded physical assessment.",
                "Schedule garment condition assessments.",
                "Inventory"
            )


    # Order by severity

    priority = {
        "High": 1,
        "Medium": 2,
        "Low": 3
    }

    alerts.sort(
        key=lambda alert: (
            priority.get(alert["severity"], 4),
            alert["reference"]
        )
    )

    return alerts

