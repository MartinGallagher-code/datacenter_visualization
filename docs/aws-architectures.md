# AWS in this viewer, or a tool of its own?

A write-up done on 2026-12-10 against version 3.2.0 (ticket DV-046). The owner
asked:

> What would it look like to have AWS items, features, etc. built into this
> tool? OR should it be a different tool? Something that allows for the
> creation and design of AWS architectures?

This page answers that question: four options compared, the existing tools
checked, and one recommendation. It changes no code. Beside it,
[`examples/aws/`](../examples/aws/) shows the "inside this viewer" option
drawn with nothing but today's syntax, so it can be looked at rather than
imagined.

- [In short](#in-short)
- [The questions, and the defaults used](#the-questions-and-the-defaults-used)
- [What the viewer already does with an AWS layout](#what-the-viewer-already-does-with-an-aws-layout)
- [The example: what is right and what is wrong](#the-example-what-is-right-and-what-is-wrong)
- [What already exists for designing AWS architectures](#what-already-exists-for-designing-aws-architectures)
- [The four options](#the-four-options)
- [Recommendation](#recommendation)
- [If the owner chooses differently](#if-the-owner-chooses-differently)
- [Sources](#sources)

## In short

- **Viewing AWS, and putting test results on it, already works here.** A
  region, its Availability Zones, a VPC, subnets, instances, a load balancer
  and the connections between them load with no warnings and draw as boxes in
  boxes. A results file paints the instances like servers in a rack.
- **Designing AWS architectures does not belong here.** It needs service
  icons, free placement, directed arrows, validation and an export AWS can
  deploy. That is a different product from "a light, static viewer for test
  results on a floor plan", and the
  [feature survey](feature-survey.md#not-recommended) already turned down a
  drag-and-drop editor for this one.
- **A separate designer is not worth building either.** AWS's own
  Infrastructure Composer designs and exports CloudFormation for nothing;
  draw.io carries AWS's current shapes for nothing; the `diagrams` package
  writes AWS diagrams as code. A new tool would add a `.dc`-style text format
  and nothing a user cannot already get.
- **Recommendation: neither a designer here nor a new tool.** Keep the
  vocabulary and the example this ticket adds, and, if AWS test runs become
  real, file one follow-up: a `dcaws` converter that writes `.dc` from what
  the AWS command line already prints, as `dcimport` and `dcfabric` do for
  netmesh and neighbour tables.

## The questions, and the defaults used

The ticket asked the owner six questions. The owner was not in the session to
answer them, so this page uses the defaults below, as the
[feature survey](feature-survey.md#how-this-was-done) did. Each can be
changed; the recommendation says which answers would change it.

| # | Question | Default used | Why |
|---|---|---|---|
| 1 | Goal: design a new architecture, view existing accounts, or put test results on where instances are? | **Test results on instances**, with viewing as a by-product | It is what this viewer already does for racks; mx, iperf and netmesh runs on EC2 are the case most like today's work. |
| 2 | Read a live AWS account, or files? | **Files only** | A static page cannot hold AWS credentials safely. Anything that reads an account belongs in a command-line converter the user runs with their own credentials. |
| 3 | Produce something AWS can deploy (CloudFormation, CDK, Terraform), or a picture? | **A picture** | Deployable output is what makes a designer a designer; Infrastructure Composer already does it (below). |
| 4 | AWS's official Architecture Icons? | **No; plain boxes and labels** | AWS allows the icons in architecture diagrams [S2], but this repository is GPL-3.0-or-later and REUSE-checked, and whether AWS's terms let the icon files be redistributed under it has not been checked. Plain shapes avoid the question. |
| 5 | Only AWS, or other clouds too? | **AWS only**, written so the same kinds would do for others | The `.dc` kinds are free words, so `region`/`vpc`/`subnet` serve Azure or GCP equally well. Nothing is AWS-specific in the viewer. |
| 6 | If a separate tool: a new repository, reading and writing `.dc`? | **Not built** (see the recommendation) | If it ever is, yes: a new project on the board, writing `.dc` so this viewer still shows results on it. |

## What the viewer already does with an AWS layout

Checked in the code at 3.2.0 and with the example, not from memory.

- **Kinds.** `dc`, `room`, `row`, `rack` and `node` have layouts of their own;
  any other word is a generic container ([README: Kinds](../README.md#kinds)).
  `cloud`, `region`, `vpc`, `az`, `subnet` and `services` in the example need
  no declaration and draw as nested boxes, shaped with `cols=` and `dir=x`.
- **Ranges and placeholders.** `az [a|b|c] id=use1-{id}` makes three AZs
  from one line, and everything under it is made once per AZ, with `{az}` in
  the instance names. That is the same multiplication that fits a campus on a
  page.
- **Per-element values.** What differs per AZ (each subnet's CIDR) cannot be
  computed from a placeholder, so it is written once per subnet in the
  [details part](../README.md#the-details-part) (`#~detail ... cidr=`) and the
  range lines stay single.
- **Connections.** `net` and `link` rules with selectors wire 38 connections
  from five lines: every load balancer node to every app instance, the app
  tier to the primary database, replication, egress through each AZ's own NAT
  gateway (`scope=az`, the generic kind works as a scope), and the S3 endpoint.
- **Results.** `examples/aws/three-tier-results.tsv` is in the
  [results format](../README.md#the-results-file-tsv), targets are instance
  names, and all 46 samples resolve. CPU, p99 latency, a PASS/FAIL health
  check and replica lag paint the instances; containers roll their children
  up as racks and rows do. A CloudWatch metric export is a wide
  `Timestamp host var1 ...` table, which the viewer already reads as it
  stands ([A table you already have](../README.md#a-table-you-already-have)).
- **Checks.** The example loads with no parser warnings, and the whole suite
  (`node tests/run.mjs --strict`, `node tests/browser.mjs --strict`) passes
  with it in `examples/`, where every example is checked.

## The example: what is right and what is wrong

Open it with its results:

```
?layout=examples/aws/three-tier.dc&results=examples/aws/three-tier-results.tsv
```

**What reads well:**

- The nesting is the AWS nesting: account, region, VPC, three AZs side by
  side, each with public, app and data subnets. The tree in the left panel
  reads like the VPC console.
- Results land where they should. With CPU on, `app-use1-c-2` is red at 90 %
  and its subnet and AZ roll up warmer than the others; with the health check
  on, it is the one FAIL. Finding the bad instance by where it is, not by
  name, is exactly the job this viewer does for racks.
- The text is short: about 25 lines of layout make 33 elements and 38
  connections.

**What looks wrong or is missing**, and what each would take:

| Gap | What the user sees | What it would take |
|---|---|---|
| No icons | Every instance, gateway, bucket and database is the same grey box with a label. An AWS reader expects the orange EC2 square and the blue RDS cylinder. | Icon drawing in `js/render.js`, and the licence question in default 4. |
| No direction | A connection is a cable, with no arrowhead. Client → ALB → app → database reads only from the net labels. | Directed links in the parser and the renderer: new syntax, and every cable routine learns which end is which. |
| One load balancer drawn three times | An ALB is one resource with a node in each AZ's subnet. The example draws three `alb-*` nodes, which is how AWS places it, but not how a diagram usually shows it. | A way to draw one element across several containers, which the layout does not have. |
| Things with no place | S3 and CloudWatch belong to no subnet. They sit in a "Regional services" box of their own, which is a made-up container. | Nothing better within this model: placement is the model. |
| Security groups, route tables, NACLs, IAM | Not shown. A security group cuts across subnets; tags (`+sg-web`) can mark membership and filter by it, but nothing draws it as a boundary. | A second kind of grouping that overlaps containers: a different layout engine. |
| Rolled-up numbers mix tiers | The AZ's CPU is the mean of its app instances and its database, which means little. | Already possible: filter the overlay (`role=app`) before reading the roll-up. A documentation point, not code. |
| Busy cables | Every ALB node to every app instance is 18 curves across the AZs. | Already possible: untick the net, or collapse the AZs. |
| The plan view and drawings | The floor-plan view, DXF/PDF export and tile placement do nothing here: there is no floor. | Nothing to do; they are for rooms. |

The first five are what a designer would need. None of them is needed to put
test results on instances.

## What already exists for designing AWS architectures

Each from its own documentation.

| Tool | What it does | Cost and form | Source |
|---|---|---|---|
| **AWS Infrastructure Composer** (in the CloudFormation console, its own console, and VS Code) | Drag, drop, configure and connect resources on a canvas; reads an existing CloudFormation template into an editable picture; writes CloudFormation. It replaced CloudFormation Designer. | AWS's own, in the console | [S1], [S3] |
| **draw.io / diagrams.net** | General diagram editor with AWS shape libraries kept current with Amazon's icon releases, plus AWS group shapes for regions, VPCs and subnets; imports from Cloudcraft. | Free, browser or desktop | [S4], [S5] |
| **Cloudcraft** (Datadog) | AWS and Azure diagrams, including "live" diagrams built by scanning a connected account through an IAM role, kept in step as it changes. | Commercial; the live mode needs a Pro subscription | [S6], [S7] |
| **`diagrams`** (Python, "Diagram as Code") | AWS, Azure, GCP, Kubernetes and on-premises nodes with their icons; `>>` draws a directed flow (`ELB >> EC2 >> RDS`); renders through Graphviz. | Free, MIT, PyPI | [S8], [S9] |
| **Mermaid `architecture-beta`** | Services, groups and edges in text, in Mermaid 11.1.0 and later; AWS icons through registered Iconify packs, which static renderers such as GitHub do not load. The syntax is marked beta and may change. | Free, text in Markdown | [S10] |

**What a new tool would add over them:** a text format that multiplies
(`az [a|b|c]` writing three AZs and everything in them) and results painted
on the picture. The first is a nicety: `diagrams` is already text, and
Infrastructure Composer works from CloudFormation, which is text. The second
is this viewer. So a new designer would mostly rebuild Infrastructure
Composer or draw.io without their icons, their validation or their export.
**Nothing found is missing that a new tool here would supply**, except
results overlays, which belong in this viewer anyway.

## The four options

### 1. Inside this viewer, small: an AWS vocabulary and a converter

**What the user sees.** The example in `examples/aws/` as the pattern: a
`.dc` with `region`, `az`, `vpc`, `subnet` and instances as nodes, results on
them, opened in the viewer exactly as a rack floor is. Later, if wanted, a
command `dcaws` (beside `dcimport` and `dcfabric`) that reads what the AWS
command line prints (`aws ec2 describe-instances`, `describe-subnets`,
`describe-vpcs`, saved to files) and writes the `.dc`, and turns a CloudWatch
export into an overlay table.

**What it changes here.** This ticket: one example, this page, a README
pointer. The converter, if filed: one Python module and its tests, no viewer
code; `dcimport.py` is about 450 lines, which is the right order of size. No
credentials ever: the user runs `aws` themselves and hands `dcaws` the files.

**Risks.** Small. The converter must follow AWS's JSON shapes, which change
rarely. The README must say plainly that this is for viewing and results,
not design.

### 2. Inside this viewer, large: a logical view with icons and design features

**What the user sees.** A third view beside the front and plan views, with
AWS icons, arrows that show request flow, security groups as overlapping
boundaries, drag-and-drop editing, and perhaps export to CloudFormation.

**What it changes here.** Most of it. A second layout engine with free
placement (today's `js/layout.js` is 1,300 lines and places by nesting
only); icon drawing and an icon set in `js/render.js` (2,400 lines); directed
links through the parser (3,200 lines) and every cable routine; an editor
that writes `.dc` back from drags; validation of AWS rules. Several times the
size of anything added since 1.0.

**Risks.** It changes what the product is, against its own stated scope and
the survey's [Not recommended](feature-survey.md#not-recommended) line ("The
text file is the product's strength"). It competes with free tools that are
far ahead. The icon licence (default 4). Every later viewer change has two
layout engines to keep working.

### 3. A separate tool: a new repository and project

**What the user sees.** A new page of its own, an AWS designer, that reads
and writes a `.dc`-like text file and can hand a layout to this viewer for
results.

**What it changes here.** Nothing, apart from perhaps a shared parser. A new
repository, a new project on the board, its own release.

**Size.** Everything in option 2, without this viewer's code to start from.

**Risks.** It rebuilds what Infrastructure Composer, draw.io and `diagrams`
already do (above), for one user, with none of their icon sets, validation or
export. "AWS" in a tool's name needs AWS's trademark guidelines checked [S11].

### 4. Neither: design with an existing tool; carry results here

**What the user sees.** AWS architectures designed in Infrastructure Composer
(free, writes CloudFormation) or drawn in draw.io; when a test runs on EC2
instances, the instances are written as a `.dc` (by hand from the example, or
by option 1's converter) and the results opened here.

**What it changes here.** The same as option 1: nothing more than the
example, this page and, if wanted, the converter.

**Risks.** None to this repository. Two tools rather than one, which is the
price of not building a designer.

## Recommendation

**Option 4, with option 1's pieces: build no designer, here or apart.**

- **Here, done in this ticket:** the AWS example and this page, so an AWS
  fleet can carry test results today with no new code.
- **Follow-up, only if AWS test runs become real work:** one ticket for a
  `dcaws` converter (files in, `.dc` and an overlay table out; no
  credentials; tests like `dcimport`'s). It is the one piece that saves real
  typing, and it is small.
- **For designing:** Infrastructure Composer when the design should become
  CloudFormation; draw.io's AWS shapes for a picture; `diagrams` for a
  picture kept as code.

**Why:** the part of the owner's question this viewer is good at, AWS
instances with results on them, already works, as the example shows. The
part it is not, designing, is a different product that free tools already do
well, and building it, here or as a new repository, would cost more than
everything added to this viewer since 1.0 for less than those tools give.

## If the owner chooses differently

- **If the goal is really design (question 1, answer a):** use
  Infrastructure Composer. If none of the tools above will do, say what they
  lack; that list is the specification for a new project (option 3), filed as
  its own project on the board, not as a feature here.
- **If a live account should be read (question 2):** that is the `dcaws`
  converter calling the AWS command line with the user's own credentials,
  never the page. Cloudcraft does this commercially [S7].
- **If AWS icons are wanted (question 4):** first check AWS's icon terms [S2]
  against GPL-3.0-or-later and REUSE, then file a ticket for icons on generic
  kinds (an `icon=` key), which would serve any vocabulary, not only AWS.
- **If other clouds matter (question 5):** nothing changes; the kinds are
  free words, and a converter per cloud would follow `dcaws`.

## Sources

Each checked on 2026-12-10.

| # | Source |
|---|---|
| S1 | AWS, "Create templates visually with Infrastructure Composer", AWS CloudFormation User Guide, <https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/infrastructure-composer-for-cloudformation.html> |
| S2 | AWS, "AWS Architecture Icons", <https://aws.amazon.com/architecture/icons/> ("We allow customers and partners to use these toolkits and assets to create architecture diagrams.") |
| S3 | AWS, "What is AWS Infrastructure Composer?", Developer Guide, <https://docs.aws.amazon.com/infrastructure-composer/latest/dg/what-is-composer.html> |
| S4 | draw.io, "AWS diagrams", <https://www.drawio.com/docs/diagram-types/aws-diagrams/> |
| S5 | draw.io, "Use Cloudcraft to export your AWS architecture to a .drawio diagram", <https://www.drawio.com/blog/drawio-aws-cloudcraft> |
| S6 | Datadog, "Live vs. snapshot diagrams" (Cloudcraft), <https://docs.datadoghq.com/cloudcraft/getting-started/live-vs-snapshot-diagrams/> |
| S7 | Datadog, "Connect your AWS account with Cloudcraft", <https://docs.datadoghq.com/cloudcraft/getting-started/connect-aws-account-with-cloudcraft/> |
| S8 | mingrammer, "Diagrams: Diagram as Code", <https://diagrams.mingrammer.com/> |
| S9 | `diagrams` on PyPI, <https://pypi.org/project/diagrams/> |
| S10 | Mermaid, "Architecture Diagrams Documentation (v11.1.0+)", <https://mermaid.js.org/syntax/architecture.html> |
| S11 | AWS, "Trademark Guidelines", <https://aws.amazon.com/trademark-guidelines/> |

**Checking them.** Each was found by search on the date above and its
summary read; the S2 quotation is as AWS's icons page gives it. AWS's icon
licence text itself was not found in that search, which is why default 4
says it has not been checked.
