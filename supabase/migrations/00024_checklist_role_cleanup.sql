-- Super Admin and General Manager don't need the front-line operational checklists
-- cluttering their own My Account page — they get oversight via the admin Checklists
-- tab already. Restrict each seeded checklist back to its actual operational role.

update checklist_templates
set applicable_roles = array['front_desk']::user_role[]
where title = 'Front Desk Checklist';

update checklist_templates
set applicable_roles = array['housekeeper']::user_role[]
where title = 'Housekeeping Checklist';

update checklist_templates
set applicable_roles = array['kitchen_staff']::user_role[]
where title = 'Kitchen Checklist';

update checklist_templates
set applicable_roles = array['maintenance_officer']::user_role[]
where title = 'Maintenance Checklist';