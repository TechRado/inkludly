## Matching-System Implementation Plan

### Step 1: Database Migration
- Create enum `care_need_category` with 5 clusters (neurodivergenz, kognition_entwicklung, koerper_mobilitaet, medizinische_begleitung, sinne_kommunikation)
- Create enum `care_need_type` with all ~20 specific needs
- Create table `care_needs_catalog` (id, category, need_type, label) as reference catalog
- Create table `sitter_care_competencies` (sitter_profile_id, care_need_type) - what sitters can handle
- Create table `child_care_needs` (child_id, care_need_type) - what children need
- RLS policies for all tables

### Step 2: Seed the catalog data
- Insert all 20 care needs into the catalog table

### Step 3: Update Sitter Profile page
- Add "Meine Fachgebiete & Erfahrungen" section with grouped checkboxes by cluster
- Load/save from `sitter_care_competencies`

### Step 4: Update Children Profile (ElternProfile page)
- Add "Besondere Bedürfnisse meines Kindes" section with identical grouped checkboxes
- Load/save from `child_care_needs`

### Step 5: Update SitterSuche (Search)
- Replace/extend filter section with the 5 clusters
- Add matching logic: prioritize sitters whose competencies overlap with selected child's needs
- Show match badges on sitter cards

### Step 6: Update SitterDetail page
- Show care competency badges grouped by cluster
