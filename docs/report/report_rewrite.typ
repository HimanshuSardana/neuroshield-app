#set page(
  paper: "a4",
  margin: (top: 1in, bottom: 1in, right: 1in, left: 1.5in),
  numbering: "1",
  number-align: center,
)

#page(numbering: none)[
  #align(center + horizon)[
    #text(22pt, weight: "bold")[NeuroShield]
    #v(0.3cm)
    #text(16pt)[Capstone Project Report]
    #v(0.3cm)
    #text(14pt, weight: "bold")[MID SEMESTER EVALUATION]
    #v(0.5cm)
    #text(13pt)[*Submitted by:*]
    #v(0.3cm)
    #grid(inset: 4pt, align: left, columns: 2, stroke: 0pt)[102303215][Mouli Bhardwaj][102303239][Nitish][102303244][Himanshu Sardana][102303246][Tavish Sood][102303247][Bir Mahinder Singh]
    #v(0.3cm)
    #text(12pt)[BE Third Year, CoE]
    #v(0.2cm)
    #text(12pt)[*CPG No*: 207 ]
    #v(0.5cm)
    #text(12pt)[Under the Mentorship of]
    #v(0.2cm)
    #text(13pt)[Dr. Ashima Singh]
    #v(0.1cm)
    #text(12pt)[Associate Professor]
    #v(0.8cm)
    #image("./assets/tietlogo.png", width: 30%)
    #v(0.3cm)
    #text(11pt, weight: "bold")[Computer Science and Engineering Department] \
    #text(11pt)[*Thapar Institute of Engineering and Technology, Patiala*] \
    #text(11pt)[*August 2026*]
  ]
]

// Start page numbering from 2
#counter(page).update(2)

#set text(
  font: "Times New Roman",
  size: 12pt,
  lang: "en",
)

#set par(
  justify: true,
  // leading: 1.5em,  // 1.5 line spacing
  first-line-indent: 0em,
)


#show heading.where(level: 1): it => {
  block(below: 1em)[
    #align(right)[
      #text(16pt, weight: "bold")[#upper(it.body)]
    ]
    #v(0.2em)
    #line(length: 100%, stroke: 1.5pt)
  ]
}

#show heading.where(level: 2): it => {
  block(below: 0.8em, above: 1.2em)[
    #text(14pt, weight: "bold")[#it.body]
  ]
}

#show heading.where(level: 3): it => {
  block(below: 0.6em, above: 1em)[
    #text(12pt, weight: "bold")[#it.body]
  ]
}

#set table(
  stroke: 0.5pt,
  inset: 8pt,
  align: left,
)

#show table: set text(size: 10pt)  // Table content font: 10

#show figure.caption: set text(size: 10pt)  // Figure/Table caption font: 10

#show figure: set block(breakable: true)
#set figure.caption(separator: [ -- ])


#pagebreak()

= Abstract

#v(0.5cm)

Early and accessible screening for neurological disorders remains a significant challenge, particularly in regions with limited access to specialized diagnostic infrastructure. This report presents NeuroShield, a low-cost, portable system designed to simultaneously assess the risk of Alzheimer's Disease and Schizophrenia through single-channel electroencephalography (EEG). Unlike conventional diagnostic setups that rely on multi-channel, gel-based electrode arrays and require specialized clinical supervision, NeuroShield combines compact, affordable acquisition hardware with a lightweight, multi-output learning pipeline capable of generating condition-specific risk scores from a shared feature representation.

The proposed system operates across three coordinated stages — signal acquisition, on-device feature extraction and inference, and result delivery through a mobile application. Several model variants were developed and evaluated to identify the most effective approach for extracting discriminative temporal patterns from resting-state EEG recordings. The mobile application supports role-based access for patients and caregivers, wireless connectivity with the acquisition hardware, and voice-assisted interaction in Hindi, thereby improving usability for non-English-speaking users. A backend service handles authentication, data management, and system observability to support reliable operation.

By consolidating affordable hardware, multi-condition risk prediction, and multilingual accessibility into a single integrated platform, NeuroShield aims to make preliminary neurological screening more widely available, particularly in underserved and resource-constrained settings, while emphasizing that its output is intended to support — not replace — clinical evaluation by qualified professionals.

#pagebreak()

= Declaration
We hereby declare that the design principles and working prototype model of the project entitled _NeuroShield_ is an authentic record of our own work carried out in the Computer Science and Engineering Department, TIET, Patiala, under the guidance of Ashima Singh during 6th semester (2024--25).

#v(0.8cm)

Date:

#v(0.8cm)

#table(
  columns: (1fr, 2fr, 1fr),
  align: (center, center, center),
  table.header([*Roll No.*], [*Name*], [*Signature*]),
  [102303215], [Mouli Bhardwaj], [],
  [102303239], [Nitish], [],
  [102303244], [Himanshu Sardana], [],
  [102303246], [Tavish Sood], [],
  [102303247], [Bir Mahinder Singh], [],
)


#v(1cm)

_Counter Signed By:_

#v(0.5cm)

#grid(
  columns: (1fr, 1fr),
  gutter: 2em,
  [
    Faculty Mentor:

    #v(0.5cm)

    Dr. Ashima Singh

    #align(right)[
      Associate Professor \
      CSED, \
      TIET, Patiala
    ]
  ],
  [],
)


#pagebreak()

= Acknowledgement
We would like to express our thanks to our mentor Ashima Singh. She has been of great help in our venture and an indispensable resource of technical knowledge. She is truly an amazing mentor to have.

We are also thankful to the Head, Computer Science and Engineering Department, the entire faculty and staff of the Computer Science and Engineering Department, and also our friends who devoted their valuable time and helped us in all possible ways towards successful completion of this project. We thank all those who have contributed either directly or indirectly towards this project.

Lastly, we would also like to thank our families for their unyielding love and encouragement. They always wanted the best for us and we admire their determination and sacrifice.

#v(0.8cm)

Date:

#v(0.8cm)

#table(
  columns: (1fr, 2fr, 1fr),
  align: (center, center, center),
  table.header([*Roll No.*], [*Name*], [*Signature*]),
  [102303215], [Mouli Bhardwaj], [],
  [102303239], [Nitish], [],
  [102303244], [Himanshu Sardana], [],
  [102303246], [Tavish Sood], [],
  [102303247], [Bir Mahinder Singh], [],
)


#pagebreak()

#outline(title: [Table of Contents])

#pagebreak()

#outline(title: [List of Figures], target: figure.where(kind: image))

#pagebreak()

#outline(title: [List of Tables], target: figure.where(kind: table))

#pagebreak()

= List of Abbreviations

#v(0.5cm)

#table(
  columns: (1fr, 3fr),
  align: (center, left),
  stroke: 0.5pt,
  inset: 8pt,
  table.header([*Abbreviation*], [*Full Form*]),
  [AD], [Alzheimer's Disease],
  [AI], [Artificial Intelligence],
  [API], [Application Programming Interface],
  [BCE], [Binary Cross-Entropy],
  [BE], [Bachelor of Engineering],
  [BLE], [Bluetooth Low Energy],
  [CNN], [Convolutional Neural Network],
  [CPG], [Capstone Project Group],
  [CSED], [Computer Science and Engineering Department],
  [EEG], [Electroencephalography],
  [EXG], [Extracellular Recording (BioAmp EXG Pill)],
  [GELU], [Gaussian Error Linear Unit],
  [GRU], [Gated Recurrent Unit],
  [HFP], [Hands-Free Profile (Bluetooth)],
  [LSTM], [Long Short-Term Memory],
  [ML], [Machine Learning],
  [MLP], [Multi-Layer Perceptron],
  [ONNX], [Open Neural Network Exchange],
  [ORM], [Object-Relational Mapping],
  [OTP], [One-Time Password],
  [REST], [Representational State Transfer],
  [SCZ], [Schizophrenia],
  [STT], [Speech-to-Text],
  [TIET], [Thapar Institute of Engineering and Technology],
  [TTS], [Text-to-Speech],
  [UI], [User Interface],
)

#pagebreak()

= Introduction

== Project Overview
NeuroShield, being a portable device, is a new, budget-friendly approach to the early, non-invasive detection of AD and SCZ. This device is an AI-driven neurological screening system that uses EEG signals. This system integrates small, custom-built hardware with a multi-output pipeline and a universal mobile app, providing comprehensive screening capabilities.

The core innovation in this device is its ability to simultaneously detect and score the risk of two different neurological disorders from a single recording channel, unlike other existing approaches that target only one of the diseases at a time. NeuroShield employs a feature extractor with condition-specific output heads, enabling efficient multi-task learning from limited clinical data.
The whole integrated system operates in three stages:
+ _Acquisition_: The hardware captures raw EEG signals
+ _Processing_: The multi output neural network extracts features and produces scores
+ _Presentation_: The display of the results on the app, which is further integrated with voice-assisted communication.

== Need Analysis
Neurological disorders are a problem for health all around the world. Alzheimer’s Disease affects more than 55 million people worldwide and this number is expected to reach 78 million by 2030 according to the World Health Organization in 2023. Schizophrenia affects about 24 million people worldwide. About 1 percent of people will have it at some point in their lives.

If we find these conditions early people can get better with treatment. The ways we diagnose them now are expensive and take a lot of time and many people cannot get to them.

For example the traditional way of using EEG to diagnose problems requires equipment with many channels, gel on the skin and a doctor who knows what they are doing.

In India there is about one neurologist for every 100,000 people and most of them are in big cities. So people who live in areas or small towns, where many neurological diseases are found cannot get EEG tests.

NeuroShield helps solve this problem by providing:
- Equipment that is not expensive: The ESP32 and BioAmp EXG Pill together cost than ₹6,000, which is much cheaper than the equipment doctors use, which costs ₹5–50 lakhs.

- A simple design: The electrodes do not need gel so people can use them by themselves or with help from a caregiver.

- A computer program that can understand the results: The NeuroShield computer program can do what a neurologist normally does.

- Support for languages: NeuroShield can talk to people in Hindi, which is important in India where many people speak different languages.

- A way for caregivers and patients to work together: The NeuroShield app, on phones helps caregivers and family members take care of patients and check on them from far away.

== Research Gaps
A survey of existing related literature reveals the following gaps:

#figure(
  table(
    columns: (2fr, 1fr),
    [*Gap*], [*Reference*],
    [Existing EEG based diagnosis systems target only a single neurological condition], [@shoeibi2021],
    [Clinical-grade EEG systems require 16-64 channels i.e multiple gel electrodes, making them inconvenient for home-based screening.],
    [Casson, 2017],

    [Existing models for EEG-based classification are usually trained and evaluated on a select group of people and lack generalisability],
    [Wang et al., 2024],

    [Existing wearable EEG systems for neurological screening rarely integrate with mobiles], [@sharma2021],
  ),
  caption: [Identified Research Gaps],
) <tab:research-gaps>

== Problem Definition and Scope

=== Problem Statement
Problem statement
The problem is that we do not have easy to use and affordable tools to check for problems. This means that people are not diagnosed on time and they do not get the treatment especially in places where resources are limited. We really need a system that's cheap, portable and can check for many neurological problems at the same time using just one EEG test.

=== Scope
- *Hardware*: We will use a channel to get the EEG data using ESP32 and BioAmp EXG Pill with dry electrodes.
- *Signal Processing*: We will filter the signals. Get the important features from the data right on the device. We will look at things like band power, Hjorth parameters and spectral entropy.
- *Machine Learning*: We will use a kind of neural network that can predict the risk of multiple neurological problems like schizophrenia and Alzheimers disease at the same time using EEG data.
- *Mobile Application*: We will make an app that can work on many platforms using React Native. The app will connect to the device using Bluetooth have roles for caregivers and patients and show the results in a way that is easy to understand.
- *Voice Integration*: We will use Bluetooth to connect to Sarvam AI and provide support for people who speak Hindi.
- *Backend*: We will make a system that uses API with authentication call management and OpenTeleme try observability.


== Assumptions and Constraints

=== Assumptions
- Prefrontal EEG (Fpz/FP1-2) sufficiently capture key biomarkers (theta slowing down in AD, Gamma alterations in SCZ)
- Resting state (eyes open vs closed) provide discriminative features.
- Public datasets + small pilot cohort with augmentation will yield generalizable models.

=== Constraints
- Small Indian pilot size necessitates reliance on data augmentation.
- Edge/mobile deployment requires lightweight models.

== Standards
The following standards and guidelines are adhered to in the development of NeuroShield
- Medical Safety: All components work at a non-harmful potential of 3.3V.
- HIPAA: Data protection and privacy considerations for health information.
- OWASP Mobile Security: Mobile application security best practices for authentication and data storage.

== Approved Objectives
The panel approved these objectives during the Proposal Evaluation.
1. We need to design and develop a device. This device is a single-channel EEG acquisition system. It will use ESP32 and BioAmp EXG Pill with electrodes.
2. The next step is to implement a real-time signal processing pipeline. This pipeline will do a things. It will do band-pass filtering from 0.5 to 29.5 Hz. It will also extract some features. These features are band power, Hjorth parameters, spectral entropy and peak alpha frequency.
3. We have to develop a deep learning model. This model will use CNN-LSTM or EEGNet. It will predict the risk scores for Schizophrenia and Alzheimer’s Disease at the time.
4. Then we will build a mobile application. This application will have BLE connectivity. It will also have role-based authentication and a simple interface. The interface will be for viewing and understanding the results.
5. The next thing is to integrate a Bluetooth HFP voice bridge with Sarvam AI. This will provide support for patients. It will be particularly useful, for Hindi.
6. Finally we will deploy a backend. This backend will have some features. It will have OTP-based authentication call management and OpenTelemetry-based system monitoring. The EEG acquisition system and the mobile application and the backend all work together to make this project complete. The multi-output deep learning model is a part of this project. The cross-platform mobile application is also very important.

== Methodology

== Project Outcomes and Deliverables
#figure(
  table(
    columns: (3fr, 1fr),
    [*Deliverable*], [*Status*],
    [ESP32-based firmware with real-time EEG filtering and BLE streaming], [Completed],
    [Multi-output ML Pipeline], [In-progress],
    [React Native Mobile App], [Completed],
    [RESTful backend with Auth and OTel], [Completed],
    [Bluetooth HFP Bridge with Voicebot integration], [In-progress],
    [Clinical validation on real-world populace], [Planned],
  ),
  caption: [Project Outcomes and Deliverables],
) <tab:deliverables>

== Novelty of Work
1. *One System For Multiple Predictions*: NeuroShield can predict the risk of getting Schizophrenia and Alzheimer’s Disease using one EEG channel. It does this by using one feature extractor and separate output heads for each condition so it can make both predictions from the input.

2. *Cost-effective*: NeuroShield uses ESP32 and BioAmp EXG Pill to get EEG readings. This setup costs less than ₹6,000. This is much cheaper than the EEG systems used in hospitals so NeuroShield is an option for places that do not have a lot of money to spend.

3. *A System That Talks To You*: NeuroShield has an interface that uses Bluetooth HFP and Sarvam AI to talk to patients in their own language, including Hindi. This makes it easier for patients who're not comfortable using a system that only speaks English.

4. *A Complete System For Mobile Health*: NeuroShield is not a machine learning model it is a complete system that includes the EEG hardware, analysis, mobile application, backend services and voice-based interaction. This means that NeuroShield takes care of everything from start to finish.

5. *A Model That Pays Attention*: The CNN-LSTM model used in NeuroShield gives importance to the parts of the EEG signal that are most relevant for making predictions. This is done using an attention mechanism on the LSTM outputs, which helps the model make predictions. NeuroShield uses this model to predict the risk of NeuroShield conditions, like Schizophrenia and Alzheimer’s Disease.

#pagebreak()

= Requirement Analysis

== Literature Survey
=== Theory Associated with Problem Area
EEG signals are indicative of electrical activity of the brain. These are recorded via electrodes placed on the scalp (The exact placements, as used in this project are as per the 10-20 system).


#figure(
  image("assets/10-20-sys.png", width: 50%),
  caption: [10-20 System],
) <fig-10-20-sys>

The signals are categorized into five "bands". _Delta_ (1-4Hz), _Theta_ (4-8Hz), _Alpha_ (8-13Hz), _Beta_ (13-30Hz) and _Gamma_ (30-50Hz). Each of these is associated with specific neurological conditions.

Clinical research has established the following biomarkers for the conditions targetted by NeuroShield.
- _Schizophrenia_: Reduced alpha power, increased theta and gamma activity @shoeibi2021
- _Alzheimer's Disease_: Slowed peak alpha frequency (from 10Hz to 8Hz), increased theta/alpha ratio and elevated delta power @wang2024lead

=== Existing Systems and Solutions

#figure(
  table(
    columns: (1.5fr, 1.5fr, 1fr, 1fr),
    [*System*], [*Approach*], [*Channels*], [*Accuracy*],
    [EEGNet @lawhern2018], [Compact CNN with depthwise/separable convolutions], [Varies (1--64)], [73--97%],
    [SzHNN @sharma2021], [CNN + LSTM hybrid for SCZ], [19], [99.9%],
    [CNN-LSTM @shoeibi2021], [1D-CNN + LSTM for SCZ], [19], [99.25%],
    [LEAD @wang2024lead], [Foundation model for AD detection], [Multi-channel], [90.91% (sensitivity)],
    [ADformer @wang2024adformer], [Multi-granularity transformer for AD], [Multi-channel], [SOTA],
    [EarSD @earsd2024], [Ear-worn wearable for epilepsy], [2], [95.3%],
    [NeuroShield (This Work)], [CNN-LSTM / EEGNet multi-output], [1], [N/A (synthetic)],
  ),
  caption: [Comparison of Existing EEG-Based Diagnostic Systems],
) <tab:existing-systems>

=== Research Findings for Existing Literature
+ _Single-channel EEG_ has been validated for seizure detection (EarSD: 95.3% accuracy), confirming the feasibility of reduced-channel systems for neurological screening (2024).
+ _CNN-LSTM architectures_ consistently outperform standalone CNN models for EEG classification tasks, achieving accuracy above 99% on single-condition SCZ detection @shoeibi2021 @sharma2021.



=== Problem(s) Identified
Despite extensive research in the field, the following problems remain unresolved:
+ No existing system provides simultaneous single-channel risk prediction for both SCZ and AD.
+ Current portable EEG systems lack integrated mobile health ecosystems.
+ The cost of portable EEG screening systems is extremely high (exceeds Rs. 10,000)


=== Survey of Tools and Technologies Used
#figure(
  table(
    columns: (1fr, 2fr, 2fr),
    align: (left, left, left),
    table.header([*Category*], [*Technology*], [*Purpose*]),
    [Hardware], [ESP32, BioAmp EXG Pill], [EEG acquisition and filtering],
    [ML Framework], [PyTorch, scikit-learn], [Model development and evaluation],
    [Mobile], [React Native, Expo, TypeScript], [Cross-platform mobile app],
    [Backend], [Bun, Hono, Drizzle ORM], [RESTful API and database],
    [Voice], [Sarvam AI], [Multilingual speech processing],
    [Bluetooth], [BLE (react-native-ble-plx)], [Wireless connectivity],
    [Observability], [OpenTelemetry, Grafana], [Telemetry and monitoring],
  ),
  caption: [Survey of Tools and Technologies],
) <tab:tools-survey>


== Software Requirement Specification

=== Introduction
==== Purpose
NeuroShield is a software system that works with EEG acquisition hardware. It processes the EEG signals it collects using a machine learning pipeline. It then shows the neurological risk assessment results through an application. The system mainly helps two types of people: patients, who go through the screening process and caregivers, like family members or healthcare workers who can watch over the patient and get their results.

==== Project Scope
NeuroShield includes the process starting from EEG signal collection and ending with showing the risk scores. The system is built to collect EEG signals as they happen and give the ML-based results with little delay. The whole project includes the hardware firmware, the machine learning models, the mobile application and the backend services.

=== Overall Description
==== Product Perspective
NeuroShield is made as a mobile health (mHealth) system with four main parts. These parts work together to collect EEG data look at it using machine learning give a mobile interface and handle the needed backend services.

1. EEG Acquisition Hardware: Takes EEG signals from the user through the electrodes.
2. ML Inference Engine: Works with the EEG data that is collected and does the machine learning-based analysis.
3. Mobile Application: Is the way people interact with the system and controls the communication, between the EEG hardware, ML engine and backend.
4. Backend Server: Manages data storage, processing, authentication and other services the app needs on the server side.

==== Product Features
+ *EEG Acquisition*: Streams single-channel EEG at 256 Hz signals in real-time over BLE.
+ *Signal Processing*: Performs band-pass filtering over said signals.
+ *Multi-output Inference*: Outputs simultaneous SCZ and AD risk prediction score.
+ *Role-based authentication*: OTP-based authentication for caregivers and patients.
+ *Voice Assistant*: Multi-language conversational support via HFP.

=== External Interface Requirements

==== User Interfaces
- *Mobile App*: A React Native + Expo app with role-based navigation. A patient can view their results and history while the caregiver can view the results of all linked patients and receive alerts. Also supports BLE device discovery to pair with the hardware device.

==== Hardware Interfaces
- *ESP32 to BioAmp EXG Pill*: Analog signal input via D34 & 3.3V power supply.
- *ESP32 to Smartphone*: BLE with custom service UUID.

==== Software Interfaces
- *Mobile App to Backend*: REST API over HTTP with JSON payloads.
- *Backend to Database*: Drizzle ORM with SQLite database.
- *HFP Bridge to Sarvam AI*: HTTPS API for STT/TTS.

=== Other Non-functional Requirements

==== Performance Requirements
- *EEG acquisition latency*: < 100ms (BLE transmission delay)
- *ML inference latency*: < 10s for a 30-second recording.
- *Backend API response time*: < 500ms.
- *Voicebot response latency*: < 3s.

==== Safety Requirements
- NeuroShield is a screening tool, not a diagnostic device. Results must be cross-verified by qualified healthcare professionals.
- The hardware operates at 3.3V, posing no safety risk to the user.
- Dry electrodes are non-invasive and hypoallergic.

==== Security Requirements
- OTP-based authentication for all users.
- BLE communcation should be end-to-end encrypted.
- No raw EEG data transmitted to the backend (Future Plan)


== Cost Analysis
#figure(
  table(
    columns: (2fr, 1fr, 1fr),
    [*Component*], [*Quantity*], [*Cost (Rs.)*],
    [ESP32 Development Board], [1], [500],
    [BioAmp EXG Pill Kit], [1], [5,200],
    [Jumper Wires], [30], [60],
    [*Total Hardware Cost*], [], [*5,760*],
  ),
  caption: [Hardware Cost Analysis],
) <tab:cost-analysis>

== Risk Analysis
#figure(
  table(
    columns: (2fr, 0.7fr, 2fr),
    [*Risk*], [*Impact*], [*Mitigation*],
    [Domain gap between synthetic and real EEG], [High], [Clinical Testing],
    [BLE connectivity dropouts], [Medium], [Reconnection logic, buffering on ESP32],
    [Model overfitting on small datasets], [Medium], [High dropout, L2 regularization and data augmentation],
  ),
  caption: [Risk Analysis],
) <tab:risk-analysis>

#pagebreak()

= Methodology Adopted

== Investigative Techniques
#figure(
  table(
    columns: (1fr, 1.5fr, 1.5fr),
    table.header([*Technique*], [*Description*], [*Project Examples*]),
    [Descriptive],
    [Investigation where scientific questions are investigated and observations are recorded and catalogued.],
    [EEG biomarker literature survey; hardware benchmarking],

    [Comparative],
    [Investigations comparing two objects or phenomena.],
    [CNN-LSTM vs. EEGNet vs. MLP architecture comparison; synthetic vs. real data evaluation],

    [Experimental],
    [Organized investigation with control groups, designed to test hypotheses with independent and dependent variables.],
    [Hyperparameter tuning (learning rate, dropout, hidden dimensions); feature ablation studies],
  ),
  caption: [Investigative Techniques],
) <tab:investigative-techniques>
#v(-5mm)
== Proposed Solution
NeuroShield proposes the following architecture to integrate signal acquisition, machine learning inference and mobile health delivery.

=== Hardware Layer
The ESP32 microcontroller interfaces with the BioAmp EXG Pill to capture raw EEG signals, performs a Butterworth band-pass filter (0.5-29.5Hz). The filtered signal is then transmitted via Bluetooth Low Energy (BLE) at 256 samples/second.

=== Machine Learning Layer
Four model architectures have been implemented and evaluated:
+ _CNN_
+ _CNN + LSTM_
+ _CNN + GRU_
+ _CNN + Transformer_

All models output continuous risk scores (0-1) via a sigmoid activation function, trained with BCE loss and L2 regularization.

=== Mobile and Backend Layer
The React Native + Expo mobile app makes use of BLE device discovery to find and connect to the ESP32, it integrates with a Hono.js based backend to implement OTP-based authentication, role-based navigation and result visualization. All backend logs, metrics and traces are recorded on a Grafana dashboard for easy observability and monitoring.

== Work Breakdown Structure
#figure(
  table(
    columns: (2fr, 1fr, 1fr),
    [*Task*], [*Duration*], [*Member(s) Involved*],
    [Hardware procurement and setup], [1 week], [Himanshu],
    [ESP32 firmware (band-pass filtering, BLE pairing)], [2 weeks], [Nitish, Bir],
    [ML pipeline (Feature extraction, Models)], [2 weeks], [Bir, Tavish],
    [Mobile App (Auth, BLE, UI)], [2 weeks], [Himanshu, Mouli],
    [Backend (API, Database, OTP)], [1 week], [Himanshu, Bir],
    [Bluetooth HFP bridge], [1 week], [Nitish],
    [Integration Testing], [Ongoing], [All],
  ),
  caption: [Work Breakdown Structure],
) <tab:wbs>

== Tools and Technology
#figure(
  table(
    columns: (1fr, 2fr),
    [*Feature*], [*Technology*],
    [Microcontroller], [ESP32],
    [EEG data procurement], [BioAmp EXG Pill],
    [ML Framework], [PyTorch],
    [Mobile App], [React Native, Expo],
    [Backend], [Bun + Hono],
    [Database], [SQLite],
    [Voice AI], [Sarvam AI],
    [Observability], [OpenTelemetry, Grafana],
  ),
  caption: [Tools and Technology],
) <tab:tools-tech>

#pagebreak()

= Design Specifications

== System Architecture
The NeuroShield system follows a layered architecture with primarily four tiers, as illustrated below.

#import "@preview/fletcher:0.5.8" as fletcher: diagram, edge, node

#v(-10mm)
#scale(70%)[
  #figure(
    diagram(
      spacing: (10mm, 14mm),
      node-stroke: 0.8pt,
      node-fill: white,
      node-inset: 12pt,
      // ── Tier 4: Backend / Cloud ──
      node(
        (0, 0),
        align(center)[*Backend / Cloud Layer* \ Bun + Hono REST API \ OTP Auth · Drizzle ORM \ OpenTelemetry],
        width: 140mm,
      ),
      edge("d", `-`),
      // ── Tier 3: Mobile App ──
      node(
        (0, 1),
        align(center)[*Mobile Application Layer* \ React Native / Expo \ BLE · Dashboard · Caregiver Views],
        width: 140mm,
      ),
      edge("d", `-`),
      // ── Tier 2: ML / Processing ──
      node(
        (0, 2),
        align(center)[*ML / Processing Layer* \ Multi-Output Model \ Feature Extraction · Inference],
        width: 140mm,
      ),
      edge("d", `-`),
      // ── Tier 1: Hardware / Acquisition ──
      node(
        (0, 3),
        align(center)[*Hardware / Acquisition Layer* \ ESP32 · BioAmp EXG Pill \ Dry Electrodes · Band-pass Filter],
        width: 140mm,
      ),
      // ── Voice bridge (side) ──
      node((2, 1), align(center)[*Voice Bridge* \ Bluetooth HFP \ Sarvam AI], width: 48mm),
      edge("l", `-`, label-side: center),
    ),
    caption: [Layered System Architecture],
  ) <fig:layered-architecture>
]
#pagebreak()
== Design Level Diagrams

=== Model Architecture Overview

All four model variants share a common CNN backbone that extracts temporal features from 19-channel EEG input, followed by architecture-specific heads for 3-class classification (Healthy, Schizophrenia, Alzheimer's).

#scale(70%)[
  #figure(
    diagram(
      spacing: (8mm, 10mm),
      node-stroke: 0.8pt,
      node-fill: white,
      node-inset: 8pt,
      node((0, 0), align(center)[*Input* \ 19 ch × 1250 samples], width: 52mm),
      edge("d"),
      node((0, 1), align(center)[*CNN Backbone (shared)* \ Conv1D × 4 blocks \ BN · ReLU · MaxPool], width: 68mm),
      // ── 4 heads in a 2×2 grid ──
      node((-1, 2), align(center)[*CNN Only* \ AvgPool + Linear], width: 44mm),
      edge("d"),
      node((1, 2), align(center)[*CNN + BiLSTM* \ 2 layers, hidden=128], width: 44mm),
      edge("d"),
      node((-1, 3), align(center)[*CNN + BiGRU* \ 2 layers, hidden=128], width: 44mm),
      node((1, 3), align(center)[*Transformer* \ 8 heads, 3 layers], width: 44mm),
      // ── Converge to output ──
      node((0, 4), align(center)[*3-Class Output* \ Healthy · Schizo · Alzheimers], width: 68mm),
    ),
    caption: [Shared CNN backbone with four architecture-specific heads],
  ) <fig:model-overview>
]

#pagebreak()
=== CNN-LSTM Architecture

The CNN-LSTM model applies a 2-layer bidirectional LSTM over CNN-extracted features, capturing long-range temporal dependencies in the EEG signal.

#align(center)[
  #scale(80%)[
    #figure(
      diagram(
        spacing: (10mm, 12mm),
        node-stroke: 0.8pt,
        node-fill: white,
        node-inset: 10pt,
        node((0, 0), align(center)[*Input* \ (19, 1250)], width: 36mm),
        edge("d", `-`),
        node((0, 1), align(center)[*Conv1D Block ×4* \ 32→64→128→128 channels], width: 60mm),
        edge("d", `-`),
        node((0, 2), align(center)[*LayerNorm* \ (batch, 78, 128)], width: 48mm),
        edge("d", `-`),
        node((0, 3), align(center)[*Bidirectional LSTM* \ 2 layers, hidden=128 \ (batch, 78, 256)], width: 60mm),
        edge("d", `-`),
        node((0, 4), align(center)[*Last Hidden State* \ (batch, 256)], width: 44mm),
        edge("d", `-`),
        node((0, 5), align(center)[*Linear(256→64)* \ BN · ReLU · Dropout(0.4)], width: 56mm),
        edge("d", `-`),
        node((0, 6), align(center)[*Linear(64→3)* \ 3-class logits], width: 40mm),
      ),
      caption: [CNN-LSTM architecture],
    ) <fig:cnn-lstm>
  ]
]

#pagebreak()
=== CNN-GRU Architecture

The CNN-GRU model replaces LSTM with a 2-layer bidirectional GRU, offering similar temporal modelling with fewer parameters.

#align(center)[
  #scale(70%)[
    #figure(
      diagram(
        spacing: (10mm, 12mm),
        node-stroke: 0.8pt,
        node-fill: white,
        node-inset: 10pt,
        node((0, 0), align(center)[*Input* \ (19, 1250)], width: 36mm),
        edge("d", `-`),
        node((0, 1), align(center)[*Conv1D Block ×4* \ 32→64→128→128 channels], width: 60mm),
        edge("d", `-`),
        node((0, 2), align(center)[*LayerNorm* \ (batch, 78, 128)], width: 48mm),
        edge("d", `-`),
        node((0, 3), align(center)[*Bidirectional GRU* \ 2 layers, hidden=128 \ (batch, 78, 256)], width: 60mm),
        edge("d", `-`),
        node((0, 4), align(center)[*Last Hidden State* \ (batch, 256)], width: 44mm),
        edge("d", `-`),
        node((0, 5), align(center)[*Linear(256→64)* \ BN · ReLU · Dropout(0.4)], width: 56mm),
        edge("d", `-`),
        node((0, 6), align(center)[*Linear(64→3)* \ 3-class logits], width: 40mm),
      ),
      caption: [CNN-GRU architecture],
    ) <fig:cnn-gru>
  ]
]

#pagebreak()
=== EEG Transformer Architecture

The Transformer variant applies multi-head self-attention over the CNN feature sequence, enabling the model to attend to any pair of time steps directly.

#v(-5mm)
#align(center)[
  #scale(80%)[
    #figure(
      diagram(
        spacing: (10mm, 12mm),
        node-stroke: 0.8pt,
        node-fill: white,
        node-inset: 10pt,
        node((0, 0), align(center)[*Input* \ (19, 1250)], width: 36mm),
        edge("d", `-`),
        node((0, 1), align(center)[*Conv1D Block ×4* \ 32→64→128→128 channels], width: 60mm),
        edge("d", `-`),
        node((0, 2), align(center)[*LayerNorm + PosEncoding* \ (batch, 78, 128)], width: 56mm),
        edge("d", `-`),
        node((0, 3), align(center)[*Transformer Encoder ×3* \ 8 heads, d=128, dff=256 \ GELU activation], width: 60mm),
        edge("d", `-`),
        node((0, 4), align(center)[*AdaptiveAvgPool1d(1)* \ (batch, 128)], width: 48mm),
        edge("d", `-`),
        node((0, 5), align(center)[*LayerNorm → Linear(128→64)* \ GELU · Dropout(0.3)], width: 56mm),
        edge("d", `-`),
        node((0, 6), align(center)[*Linear(64→3)* \ 3-class logits], width: 40mm),
      ),
      caption: [EEG Transformer architecture],
    ) <fig:transformer>
  ]
]

== User Interface Diagrams

== Snapshots of Working Prototype

=== Step 1: Device Setup

=== Step 2: EEG Acquisition

=== Step 3: BLE Connection

=== Step 4: Feature Extraction and Inference

=== Step 5: Result Presentation

#pagebreak()

= Conclusions and Future Scope
The NeuroShield system shows that we can actually build an affordable system to check for Schizophrenia and Alzheimer’s Disease at the same time using just one EEG channel. From the work we did on this project we can say the following things:

1. We can use one system to learn about both diseases: We can use a system that looks at the EEG features and then uses separate parts to figure out the risk scores for Schizophrenia and Alzheimer’s Disease. This way the system can look at the patterns in the EEG features and also find patterns that are specific to each disease.

2. We do not need great equipment to get good EEG signals: We used the ESP32 and BioAmp EXG Pill, which costs less than ₹6000 and it worked well enough to get the features we needed from the EEG signals. We were able to get features like the theta/alpha ratio, peak alpha frequency and Hjorth parameters from the signals we recorded.

3. We can put all the parts of the system together: We were able to connect the system from getting the EEG signals and sending them through Bluetooth to using machine learning to make sense of the signals and showing the results on a mobile application.

4. Support for languages makes the system more accessible: We added Bluetooth HFP and Sarvam AI to the system so it can now talk to people in Hindi, which makes it easier, for people who prefer to speak in their local language to use the NeuroShield system.

== Work Accomplished
The following objectives approved during the Proposal Evaluation have been accomplished.

#figure(
  table(
    columns: (2fr, 1fr),
    [*Objective*], [*Status*],
    [Portable single-channel EEG acquisition hardware (ESP32 + BioAmp EXG Pill)], [Done],
    [Real-time signal processing with band-pass filtering and feature extraction], [Done],
    [Multi Output Deep Learning Model(s)], [Done],
    [Cross-platform mobile app with BLE, auth and result visualization], [Done],
    [Bluetooth HFP voice bridge with Multi-language support], [Done],
    [RESTful backend with OTP auth and OTel], [Done],
  ),
  caption: [Work Accomplished],
) <tab:work-accomplished>

== Conclusions

== Environmental / Economic / Social Benefits

=== Environmental Benefits
- Less travel to centres, which helps lower emissions from travel.
- Cost-effective and repairable hardware helps cut down on electronic waste.
- Battery-powered ESP32 makes the system energy-efficient and easy to carry around.

=== Economic Benefits
- The hardware cost is less than ₹1,500 compared to ₹5–50 lakhs for EEG systems.
- It reduces the need for consultation during the first check.
- Low cost makes it possible to deploy this system widely at health centres.

=== Social Benefits
- It makes neurological screening available in areas that do not have resources.
- It lets caregivers check on patients from a distance.
- Hindi voice support helps people who do not speak English use the system better.
- Screening done at home gives privacy and is easier, for the user.

== Future Work Plan
#figure(
  table(
    columns: (2fr, 1fr),
    table.header([*Future Direction*], [*Timeline*]),
    [Clinical validation on public EEG datasets (DEED, PhysioNet EEG Dementia, TUH Corpus)], [Ongoing],
    [On-device quantized inference (TFLite / ONNX) for offline operation], [1-2 weeks],
    [3D Printed case for hardware], [1 week],
  ),
  caption: [Future Work Plan],
) <tab:future-work>


#pagebreak()

// ════════════════════════════════════════════════════════════════════════════
// APPENDIX A: REFERENCES
// ════════════════════════════════════════════════════════════════════════════

#bibliography("refs.bib", style: "ieee", title: [References])
// #pagebreak()
// = Plagiarism Report
